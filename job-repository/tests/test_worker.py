"""The parse queue: ingest only queues a page, the worker parses and stores it."""

import time
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text

from pica_job_repository import db, ingest, worker
from pica_job_repository.store import Posting, QueuedPage
from tests.conftest import INGEST, TEST_DB, page, write_source

A = "https://jobs.example.com/a"
B = "https://jobs.example.com/b"


def _push(client, link, html="x", source="fake"):
    return client.post("/v1/ingest/postings", json={"source": source, "link": link, "html": html}, headers=INGEST).json()


def test_a_pushed_page_is_queued_compressed_and_parsed_by_the_worker(client, session, sources_dir):
    write_source(sources_dir)
    html = page("Backend Dev", "ACME") + "padding " * 2000
    assert _push(client, A, html) == {"status": "queued", "id": None}
    assert _push(client, A, html) == {"status": "queued", "id": None}  # queued once
    queued = session.scalar(select(QueuedPage))
    assert session.scalar(select(func.count()).select_from(QueuedPage)) == 1
    assert len(queued.html_z) * 10 < len(html) and queued.html == html
    assert session.scalar(select(Posting)) is None

    assert worker.drain(db.session_factory()) == 1
    session.expire_all()
    posting = session.scalar(select(Posting))
    assert posting.title == "Backend Dev" and posting.html == html
    assert session.scalar(select(QueuedPage)) is None
    assert _push(client, A, html) == {"status": "known", "id": posting.id}


def test_seen_counts_queued_links_as_known(client, sources_dir):
    write_source(sources_dir)
    _push(client, A)
    res = client.post("/v1/ingest/sources/fake/seen", json={"links": [A, B]}, headers=INGEST)
    assert res.json() == {"unknown": [B]}


def test_two_workers_never_claim_the_same_page(client, session):
    for n in range(5):
        _push(client, f"{A}/{n}")
    sessions = db.session_factory()
    with sessions() as first, sessions() as second:
        mine, theirs = worker.claim(first, batch=3), worker.claim(second, batch=10)
    assert len(mine) == 3 and len(theirs) == 2 and not set(mine) & set(theirs)
    with sessions() as third:
        assert worker.claim(third) == []


def test_a_claim_of_a_dead_worker_is_taken_over(client, session):
    _push(client, A)
    sessions = db.session_factory()
    with sessions() as s:
        (page_id,) = worker.claim(s)
        assert worker.claim(s) == []
        s.get(QueuedPage, page_id).claimed_at = datetime.now(UTC) - worker.CLAIM_TIMEOUT - timedelta(seconds=1)
        s.commit()
        assert worker.claim(s) == [page_id]


def test_a_failing_page_is_retried_later_then_dropped(client, session, monkeypatch: pytest.MonkeyPatch):
    def broken(*_args):
        raise RuntimeError("database is locked")

    monkeypatch.setattr(worker, "store_page", broken)
    _push(client, A)
    sessions = db.session_factory()
    for attempt in range(1, worker.MAX_ATTEMPTS + 1):
        with sessions() as s:
            (page_id,) = worker.claim(s)
            assert worker.process(s, page_id) is None
            queued = s.get(QueuedPage, page_id)
            if attempt < worker.MAX_ATTEMPTS:
                assert (queued.attempts, queued.last_error) == (attempt, "RuntimeError: database is locked")
                assert worker.claim(s) == []  # not before the claim times out
                queued.claimed_at = datetime.now(UTC) - worker.CLAIM_TIMEOUT - timedelta(seconds=1)
                s.commit()
            else:
                assert queued is None


def test_the_embedded_worker_parses_pushed_pages(settings, session, sources_dir, monkeypatch: pytest.MonkeyPatch):
    from pica_job_repository.api import create_app

    monkeypatch.setattr(settings, "worker", "embedded")
    write_source(sources_dir)
    with TestClient(create_app(settings)) as client:
        _push(client, A, page("Dev", "ACME"))
        for _ in range(100):
            session.expire_all()
            if session.scalar(select(Posting)) is not None:
                break
            time.sleep(0.05)
    assert session.scalar(select(Posting)).title == "Dev"


def test_healthz_checks_the_database_and_optionally_ingest_and_the_queue(client, session):
    assert client.get("/healthz").json() == {"status": "ok"}
    res = client.get("/healthz", params={"max_ingest_age": 3600})
    assert (res.status_code, res.json()) == (503, {"status": "no recent ingest"})
    client.post("/v1/ingest/sources/fake/seen", json={"links": []}, headers=INGEST)
    assert client.get("/healthz", params={"max_ingest_age": 3600}).status_code == 200

    assert client.get("/healthz", params={"max_queue_age": 60}).status_code == 200
    _push(client, A)
    assert client.get("/healthz", params={"max_queue_age": 60}).status_code == 200
    session.execute(QueuedPage.__table__.update().values(received_at=datetime.now(UTC) - timedelta(minutes=5)))
    session.commit()
    res = client.get("/healthz", params={"max_queue_age": 60})
    assert (res.status_code, res.json()) == (503, {"status": "parse backlog"})


def test_healthz_fails_when_the_database_does_not_answer(client, monkeypatch: pytest.MonkeyPatch):
    from sqlalchemy.orm import Session

    def down(*_args, **_kwargs):
        raise RuntimeError("connection refused")

    monkeypatch.setattr(Session, "get", down)
    res = client.get("/healthz")
    assert (res.status_code, res.json()) == (503, {"status": "database unavailable"})


@pytest.mark.skipif(not TEST_DB.startswith("postgresql"), reason="Postgres only")
def test_a_new_posting_holds_the_feed_lock_until_it_commits(session, sources_dir):
    """Sequence ids could otherwise commit out of order, and a feed cursor skip one."""
    write_source(sources_dir)
    held = text("SELECT count(*) FROM pg_locks WHERE locktype = 'advisory' AND objid = :key")
    assert ingest.store_page(session, "fake", A, page("Dev", "ACME"))[0] == "new"
    with db.session_factory()() as other:
        assert other.scalar(held, {"key": ingest.FEED_LOCK}) == 1
        session.commit()
        assert other.scalar(held, {"key": ingest.FEED_LOCK}) == 0
