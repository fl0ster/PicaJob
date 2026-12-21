"""The job feed (the job repository) as the Jobs page sees it.

``GET /api/feed`` reports the connection: which repository is used (chosen on the Jobs page,
else the server's ``JOB_REPOSITORY_URL``, else none: ``configured`` is false), whether it
answers, how the last sync went and which sources recently missed postings (pruned while
this app was not syncing). The Jobs page only shows it when something is wrong (``ok`` is false).

``PUT /api/feed/repository`` saves the repository address (and token) entered on the Jobs
page; another address starts a sync from its feed's start. ``POST /api/feed/repository/test``
checks an address without saving it.

``POST /api/feed/sync`` pulls new postings now (``app.tasks.ingest.ingest_postings``), the
same job the scheduler runs every ``feed_sync_interval_seconds``: when that one is already
queued or running, its id is returned instead of queuing a second sync. Scraping itself
(which sources, how often, run now) is configured on the scraper's own config page.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from rq import Queue
from rq.job import Job
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_session
from app.integrations.scraper import ScraperClient, ScraperError, ScraperFactory, get_scraper, get_scraper_factory
from app.models import FeedState, JobRepositorySettings
from app.queue import get_queue
from app.scheduler.feed import enqueue_feed_sync
from app.services.job_repository import connection, normalize_url, save_connection

router = APIRouter()
log = logging.getLogger(__name__)

TRUNCATION_NOTICE = timedelta(days=7)
"""How long a "postings were missed" notice stays up after the sync that noticed it."""

JobStatus = Literal["queued", "started", "deferred", "finished", "failed", "stopped", "scheduled", "canceled"]


def _utc(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value


class Truncated(BaseModel):
    source: str
    at: datetime


class FeedStatus(BaseModel):
    ok: bool
    """Nothing to report: the scraper answers, the last sync succeeded, nothing was missed."""
    configured: bool
    """A job repository is chosen (or set by the server); without one no jobs are pulled."""
    scraper_url: str | None
    """The repository's address; ``None`` when none is configured."""
    url_source: Literal["saved", "env"] | None = None
    """Where the address comes from: the Jobs page or the server's ``JOB_REPOSITORY_URL``."""
    has_token: bool = False
    """A read token is sent to it (the token itself is never returned)."""
    managed: bool
    """A job repository token is configured (a remote repository); else the bundled one."""
    reachable: bool
    error: str | None = None
    """Why the scraper could not be reached just now."""
    last_sync_at: datetime | None = None
    last_sync_error: str | None = None
    """Error of the last sync (``None`` when it succeeded)."""
    truncated: list[Truncated] = []
    """Sources whose postings were missed recently (the app was not syncing for longer than
    the feed keeps them)."""


class SyncJob(BaseModel):
    job_id: str
    status: JobStatus
    count: int | None = None
    """Postings read (once finished)."""
    new: int | None = None
    """Jobs created (once finished)."""
    error: str | None = None


class RepositoryIn(BaseModel):
    url: str = Field(max_length=2048)
    """The repository's address; blank = the server's default (``JOB_REPOSITORY_URL``) again."""
    token: str | None = Field(None, max_length=4096)
    """Its read token; ``None`` = keep the saved one, ``""`` = none."""


class RepositoryTest(BaseModel):
    ok: bool
    """The repository answered its meta, category and source lists."""
    url: str
    error: str | None = None
    version: str | None = None
    categories: int | None = None
    """Role categories it offers."""
    sources: int | None = None
    """Job boards it serves."""


def _status(session: Session, settings: Settings, scraper: ScraperClient | None) -> FeedStatus:
    """The feed status; ``scraper`` is a client of the current repository (``None`` = build one)."""
    conn = connection(session, settings)
    origin = session.scalar(select(FeedState).where(FeedState.stream == FeedState.ORIGIN))
    since = datetime.now(UTC) - TRUNCATION_NOTICE
    # One cursor per source and category: report each source once, at its latest miss.
    missed: dict[str, datetime] = {}
    for row in session.scalars(
        select(FeedState).where(FeedState.stream.like(f"{FeedState.POSTINGS_PREFIX}%"), FeedState.truncated_at.is_not(None))
    ):
        at, source = _utc(row.truncated_at), FeedState.source_of(row.stream)
        if at >= since and (source not in missed or at > missed[source]):
            missed[source] = at
    truncated = [Truncated(source=source, at=at) for source, at in sorted(missed.items())]
    out = FeedStatus(
        ok=True,
        configured=conn.configured,
        scraper_url=conn.url,
        url_source=conn.source,
        has_token=bool(conn.token),
        managed=bool(conn.token),
        reachable=False,
        last_sync_at=_utc(origin.last_sync_at) if origin else None,
        last_sync_error=origin.last_error if origin else None,
        truncated=truncated,
    )
    if not conn.configured:
        out.ok = False
        return out
    try:
        (scraper or ScraperClient(settings, url=conn.url, token=conn.token)).meta()
        out.reachable = True
    except ScraperError as exc:
        out.error = str(exc)
    out.ok = out.reachable and out.last_sync_error is None and not truncated
    return out


@router.get("", response_model=FeedStatus)
def feed_status(
    session: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    scraper: Annotated[ScraperClient, Depends(get_scraper)],
) -> FeedStatus:
    return _status(session, settings, scraper)


def _token_after_save(session: Session, settings: Settings, token: str | None) -> str:
    """The token a repository saved with ``token`` is asked with (see ``save_connection``)."""
    if token is not None:
        return token.strip()
    row = session.scalar(select(JobRepositorySettings))
    return row.token if row is not None and row.token is not None else settings.scraper_token


@router.put("/repository", response_model=FeedStatus)
def save_repository(
    payload: RepositoryIn,
    session: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    queue: Annotated[Queue, Depends(get_queue)],
    factory: Annotated[ScraperFactory, Depends(get_scraper_factory)],
) -> FeedStatus:
    """Save the repository chosen on the Jobs page. Another address than before starts a feed
    sync now: its feed is read from the start (``app.tasks.ingest.check_origin``)."""
    before = connection(session, settings)
    try:
        save_connection(session, payload.url, payload.token)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    after = connection(session, settings)
    if after.url is not None and (after.url, after.token) != (before.url, before.token):
        enqueue_feed_sync(queue, settings, at_front=True)
    return _status(session, settings, factory(after.url, after.token) if after.url else None)


@router.post("/repository/test", response_model=RepositoryTest)
def check_repository(
    payload: RepositoryIn,
    session: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    factory: Annotated[ScraperFactory, Depends(get_scraper_factory)],
) -> RepositoryTest:
    """Check that ``url`` answers as a job repository, without saving it. ``token=None`` uses
    the token saving it would keep."""
    try:
        url = normalize_url(payload.url)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    client = factory(url, _token_after_save(session, settings, payload.token))
    out = RepositoryTest(ok=False, url=url)
    try:
        out.version = client.meta().version
        out.categories = len(client.categories())
        out.sources = len(client.sources())
    except ScraperError as exc:
        out.error = str(exc)
        return out
    out.ok = True
    return out


def _sync_job(job: Job) -> SyncJob:
    job_status = job.get_status(refresh=False)
    out = SyncJob(job_id=job.id, status=job_status)
    if job_status == "finished":
        result = job.return_value() or {}
        out.count, out.new = result.get("count"), result.get("new")
    elif job_status == "failed":
        latest = job.latest_result()
        out.error = (latest.exc_string or "").strip().splitlines()[-1] if latest and latest.exc_string else "sync failed"
    return out


@router.post("/sync", response_model=SyncJob, status_code=status.HTTP_202_ACCEPTED)
def sync_now(
    settings: Annotated[Settings, Depends(get_settings)],
    queue: Annotated[Queue, Depends(get_queue)],
) -> SyncJob:
    """Pull new postings from the feed now (or follow the sync already under way)."""
    job, _ = enqueue_feed_sync(queue, settings, at_front=True)
    return _sync_job(job)
