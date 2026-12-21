"""``/api/queue``: current and pending background jobs, and cancelling the waiting ones."""

from datetime import UTC, date, datetime
from types import SimpleNamespace

from rq.executions import Execution
from rq.job import Job

from app.api.routes.cv import reconcile_cv
from app.models import Job as Job_
from app.models import PendingJobParseRun, WorkHistoryEntry
from app.queue import CANCELLED, feed_queue_for, offer_meta
from app.tasks.ingest import ingest_postings
from app.tasks.parse.parse import enqueue_parse_jobs
from app.tasks.work_history.prefill import enqueue_prefill
from app.tenancy import tenant_context
from tests.conftest import ensure_source

BASE = "/api/queue"


def test_empty_queue(client):
    assert client.get(BASE).json() == {"current": None, "pending": [], "pending_count": 0}


def test_reports_current_and_pending_in_order(client, fake_queue):
    first = fake_queue.enqueue(ingest_postings, job_id="a" * 32)
    second = fake_queue.enqueue(ingest_postings, job_id="b" * 32, description="job feed sync")

    # Simulate the worker having picked up ``first``.
    fake_queue.remove(first)
    first.set_status("started")
    with fake_queue.connection.pipeline() as pipe:
        Execution.create(first, ttl=600, pipeline=pipe)
        pipe.execute()

    body = client.get(BASE).json()
    assert body["current"]["job_id"] == first.id
    assert body["current"]["kind"] == "ingest_postings"
    assert body["current"]["description"] == "ingest_postings()"
    assert body["current"]["status"] == "started"
    assert body["pending_count"] == 1
    assert [p["job_id"] for p in body["pending"]] == [second.id]
    assert body["pending"][0]["description"] == "job feed sync"
    assert body["pending"][0]["status"] == "queued"


def test_feed_evaluations_are_listed_after_the_main_queue(client, fake_queue):
    feed = feed_queue_for(fake_queue)
    scored = feed.enqueue(print, job_id="f" * 32, meta={"title": "Data Engineer", "company": "ACME"})
    feed.enqueue(print, job_id="g" * 32)
    cv = fake_queue.enqueue(ingest_postings, job_id="c" * 32)

    body = client.get(BASE).json()
    assert [(p["job_id"], p["queue"]) for p in body["pending"]] == [
        (cv.id, "main"),
        (scored.id, "feed"),
        ("g" * 32, "feed"),
    ]
    assert body["pending"][1]["meta"]["title"] == "Data Engineer"
    assert body["pending_count"] == 3
    # ``limit`` caps the combined list; the count stays whole.
    limited = client.get(BASE, params={"limit": 2}).json()
    assert [p["job_id"] for p in limited["pending"]] == [cv.id, scored.id]
    assert limited["pending_count"] == 3


def _start(queue, job):
    """Simulate the worker having picked up ``job``."""
    queue.remove(job)
    job.set_status("started")
    with queue.connection.pipeline() as pipe:
        Execution.create(job, ttl=600, pipeline=pipe)
        pipe.execute()


def test_cancels_one_waiting_job_as_failed(client, fake_queue):
    keep = fake_queue.enqueue(ingest_postings, job_id="a" * 32)
    drop = fake_queue.enqueue(ingest_postings, job_id="b" * 32)

    body = client.delete(f"{BASE}/pending/{drop.id}").json()

    assert [p["job_id"] for p in body["pending"]] == [keep.id]
    assert body["pending_count"] == 1
    cancelled = Job.fetch(drop.id, connection=fake_queue.connection)
    assert cancelled.get_status() == "failed"
    assert cancelled.latest_result().exc_string == CANCELLED
    assert drop.id in fake_queue.failed_job_registry.get_job_ids()


def test_cancels_a_feed_evaluation(client, fake_queue):
    feed = feed_queue_for(fake_queue)
    feed.enqueue(print, job_id="f" * 32)

    assert client.delete(f"{BASE}/pending/{'f' * 32}").json()["pending_count"] == 0
    assert feed.get_job_ids() == []


def test_cancel_refuses_unknown_and_started_jobs(client, fake_queue):
    assert client.delete(f"{BASE}/pending/{'x' * 32}").status_code == 404
    with tenant_context("someone-else"):
        theirs = fake_queue.enqueue(ingest_postings)
    assert client.delete(f"{BASE}/pending/{theirs.id}").status_code == 404
    assert fake_queue.get_job_ids() == [theirs.id]

    running = fake_queue.enqueue(ingest_postings, job_id="r" * 32)
    _start(fake_queue, running)
    assert client.delete(f"{BASE}/pending/{running.id}").status_code == 409
    assert client.get(BASE).json()["current"]["job_id"] == running.id


def test_cancel_all_empties_both_queues_but_not_the_running_job(client, fake_queue):
    running = fake_queue.enqueue(ingest_postings, job_id="r" * 32)
    _start(fake_queue, running)
    for i in range(3):
        fake_queue.enqueue(ingest_postings, job_id=f"m{i}")
        feed_queue_for(fake_queue).enqueue(print, job_id=f"f{i}")
    with tenant_context("someone-else"):
        theirs = fake_queue.enqueue(ingest_postings)

    # More waiting than the panel lists: every one is cancelled.
    body = client.delete(f"{BASE}/pending", params={"limit": 2}).json()

    assert body["current"]["job_id"] == running.id
    assert (body["pending"], body["pending_count"]) == ([], 0)
    assert fake_queue.get_job_ids() == [theirs.id]
    assert feed_queue_for(fake_queue).get_job_ids() == []


def test_cancelled_parse_and_prefill_are_marked_failed(client, fake_queue, db_session):
    job = Job_(link="https://example.com/1", source=ensure_source(db_session))
    pending = PendingJobParseRun(job=job)
    entry = WorkHistoryEntry(date_start=date(2020, 1, 1), employer="Acme", role="Dev", prefill_state="queued")
    db_session.add_all([job, pending, entry])
    db_session.commit()
    enqueue_parse_jobs(db_session, [pending], queue=fake_queue)
    enqueue_prefill(db_session, fake_queue, entry)

    assert client.delete(f"{BASE}/pending").json()["pending_count"] == 0

    db_session.expire_all()
    assert (pending.status, pending.error) == (PendingJobParseRun.STATUS_FAILED, CANCELLED)
    assert entry.prefill_state == WorkHistoryEntry.PREFILL_FAILED


def test_a_cancelled_cv_shows_as_failed(client, fake_queue):
    job = fake_queue.enqueue(print, job_id="c" * 32)
    client.delete(f"{BASE}/pending/{job.id}")

    cv = SimpleNamespace(status="queued", rq_job_id=job.id, created_at=datetime.now(UTC), error=None)
    reconcile_cv(SimpleNamespace(commit=lambda: None), fake_queue, cv)

    assert (cv.status, cv.error) == ("failed", CANCELLED)


def test_offer_meta_names_the_offer_and_leaves_out_what_is_unknown():
    acme = SimpleNamespace(name="Acme")
    assert offer_meta(SimpleNamespace(title="Data Engineer", company=acme)) == {"title": "Data Engineer", "company": "Acme"}
    assert offer_meta(SimpleNamespace(title="Data Engineer", company=None)) == {"title": "Data Engineer"}
    assert offer_meta(SimpleNamespace(title=None, company=SimpleNamespace(name=""))) == {}
    assert offer_meta(None) == {}
