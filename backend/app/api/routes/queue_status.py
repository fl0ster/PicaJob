"""``GET /api/queue``: what the background worker is doing right now.

Returns the job currently being processed (from RQ's started-job registries) and the jobs
still waiting, in the order the worker will pick them up: the main queue first, then the
feed's evaluations (``app.queue.feed_queue_for``), which the worker only takes while the
main queue is empty. Meant for cheap
polling by the UI, so only lightweight job metadata is returned (no results / HTML).

``DELETE /api/queue/pending/{job_id}`` cancels one waiting job and ``DELETE /api/queue/pending``
every waiting one (``app.queue.cancel_pending``); the running job is left alone. Both return the
queue as it is afterwards.
"""

from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from rq import Queue
from rq.exceptions import NoSuchJobError
from rq.job import Job
from rq.registry import StartedJobRegistry
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import PendingJobParseRun, WorkHistoryEntry
from app.queue import CANCELLED, cancel_pending, feed_queue_for, fetch_tenant_job, get_queue, own_job_ids
from app.tenancy import current_tenant

router = APIRouter()


class QueueJob(BaseModel):
    job_id: str
    kind: str
    """Short task name, e.g. ``scrape``, ``parse_job``, ``compile_latex``."""
    description: str
    status: str
    enqueued_at: str | None = None
    started_at: str | None = None
    meta: dict[str, Any] = {}
    """Lightweight job details, e.g. ``title`` and ``company`` of a job being scored."""
    queue: Literal["main", "feed"] = "main"
    """``feed``: one of a feed sync's evaluations, run while nothing else is waiting."""


class QueueStatus(BaseModel):
    current: QueueJob | None
    pending: list[QueueJob]
    pending_count: int


def _iso(value) -> str | None:
    return value.isoformat() if value else None


def _kind(job: Job) -> str:
    # ``func_name`` is the dotted path (``app.tasks.ingest.ingest_postings``); keep the leaf.
    return (job.func_name or "job").rsplit(".", 1)[-1]


def _to_out(job: Job, queue: Literal["main", "feed"]) -> QueueJob:
    kind = _kind(job)
    description = job.description or kind
    # RQ's default description is the full call repr (``app.tasks...ingest_postings()``);
    # replace that with something readable.
    if description.startswith("app."):
        args = ", ".join(repr(a) for a in job.args) if job.args else ""
        description = f"{kind}({args})"
    return QueueJob(
        job_id=job.id,
        kind=kind,
        description=description,
        status=job.get_status(refresh=False) or "unknown",
        enqueued_at=_iso(job.enqueued_at),
        started_at=_iso(job.started_at),
        meta={k: v for k, v in (job.meta or {}).items() if isinstance(v, (str, int, float, bool))},
        queue=queue,
    )


def _queues(queue: Queue) -> tuple[tuple[Literal["main", "feed"], Queue], ...]:
    return (("main", queue), ("feed", feed_queue_for(queue)))


def _status(queue: Queue, limit: int) -> QueueStatus:
    tenant = current_tenant.get()
    current: QueueJob | None = None
    pending: list[QueueJob] = []
    pending_count = 0
    for name, q in _queues(queue):
        started_ids, pending_ids = StartedJobRegistry(queue=q).get_job_ids(), q.get_job_ids()
        # Only the current tenant's jobs (all of them, in a single-tenant install).
        started_ids, pending_ids = own_job_ids(q, started_ids, tenant), own_job_ids(q, pending_ids, tenant)
        # A single worker processes one job at a time; anything else here is a stale entry
        # from a crashed worker, which the registry cleans up on its own.
        if current is None:
            started = Job.fetch_many(started_ids, connection=q.connection)
            current = next((_to_out(j, name) for j in started if j is not None), None)
        room = max(0, limit - len(pending))
        fetched = Job.fetch_many(pending_ids[:room], connection=q.connection) if room else []
        pending += [_to_out(j, name) for j in fetched if j is not None]
        pending_count += len(pending_ids)
    return QueueStatus(current=current, pending=pending, pending_count=pending_count)


def _after_cancel(session: Session, job: Job) -> None:
    """What a cancelled job left waiting in the database that no RQ reconciliation picks up:
    a parse run (``app.tasks.parse``) and a work-history prefill (``app.tasks.work_history.prefill``).
    The rest (CVs, prep sheets, career growth, ...) read the job's failure from RQ."""
    kind, meta = _kind(job), job.meta or {}
    if kind == "parse_job" and isinstance(meta.get("pending_id"), int):
        run = session.get(PendingJobParseRun, meta["pending_id"])
        if run is not None and run.status == PendingJobParseRun.STATUS_NOT_STARTED:
            run.status = PendingJobParseRun.STATUS_FAILED
            run.error = CANCELLED
    elif kind == "prefill_work_entry" and isinstance(meta.get("work_history_id"), int):
        entry = session.get(WorkHistoryEntry, meta["work_history_id"])
        if entry is not None and entry.prefill_state == WorkHistoryEntry.PREFILL_QUEUED:
            entry.prefill_state = WorkHistoryEntry.PREFILL_FAILED


@router.get("", response_model=QueueStatus)
def queue_status(queue: Annotated[Queue, Depends(get_queue)], limit: int = 50) -> QueueStatus:
    return _status(queue, limit)


@router.delete("/pending", response_model=QueueStatus)
def cancel_all_pending(
    queue: Annotated[Queue, Depends(get_queue)],
    session: Annotated[Session, Depends(get_session)],
    limit: int = 50,
) -> QueueStatus:
    """Cancel every job of the current tenant still waiting, on both queues."""
    tenant = current_tenant.get()
    for _, q in _queues(queue):
        for job in Job.fetch_many(own_job_ids(q, q.get_job_ids(), tenant), connection=q.connection):
            if job is not None and cancel_pending(q, job):
                _after_cancel(session, job)
    session.commit()
    return _status(queue, limit)


@router.delete("/pending/{job_id}", response_model=QueueStatus)
def cancel_one_pending(
    job_id: str,
    queue: Annotated[Queue, Depends(get_queue)],
    session: Annotated[Session, Depends(get_session)],
    limit: int = 50,
) -> QueueStatus:
    """Cancel the waiting job ``job_id``; 409 once the worker has taken it (or it is done)."""
    try:
        job = fetch_tenant_job(job_id, queue)
    except NoSuchJobError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "unknown job") from exc
    q = next((q for _, q in _queues(queue) if q.name == job.origin), None)
    if q is None or not cancel_pending(q, job):
        raise HTTPException(status.HTTP_409_CONFLICT, "the job is no longer waiting")
    _after_cancel(session, job)
    session.commit()
    return _status(queue, limit)
