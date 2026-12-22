"""The parse worker: turns queued pages (``ingest_queue``) into postings.

Ingest only queues a pushed page (``ingest.enqueue``). The worker claims queued pages, parses
them with ``ingest.store_page`` and deletes each from the queue in the same transaction, so a
page is stored once or stays queued. It runs as a thread of the API (``JOB_REPOSITORY_WORKER=
embedded``, the default) or as processes of its own (``external``: ``python -m
pica_job_repository worker``), several at once if parsing needs more CPU: a claim is a
conditional update, so two workers never take the same page."""

from __future__ import annotations

import logging
import threading
from datetime import UTC, datetime, timedelta

from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session, sessionmaker

from pica_job_repository.ingest import store_page
from pica_job_repository.store import QueuedPage

log = logging.getLogger(__name__)

CLAIM_BATCH = 20
"""Pages a worker claims at a time."""
CLAIM_TIMEOUT = timedelta(minutes=10)
"""A claim older than this belongs to a worker that died: another worker takes the page."""
MAX_ATTEMPTS = 5
"""A page whose parsing failed this often (a database error, not an unparseable page, which
is stored with ``parse_error``) is dropped from the queue; the scraper pushes it again."""
POLL_INTERVAL = 2.0
"""Seconds an idle worker waits before it looks at the queue again (sooner when woken)."""


def _claimable(now: datetime):
    return or_(QueuedPage.claimed_at.is_(None), QueuedPage.claimed_at < now - CLAIM_TIMEOUT)


def claim(session: Session, batch: int = CLAIM_BATCH) -> list[int]:
    """Claim up to ``batch`` queued pages, oldest first. Commits."""
    now = datetime.now(UTC)
    ids = list(session.scalars(select(QueuedPage.id).where(_claimable(now)).order_by(QueuedPage.id).limit(batch)))
    claimed = []
    for page_id in ids:
        taken = session.execute(
            update(QueuedPage).where(QueuedPage.id == page_id, _claimable(now)).values(claimed_at=now)
        ).rowcount
        if taken:
            claimed.append(page_id)
    session.commit()
    return claimed


def process(session: Session, page_id: int) -> str | None:
    """Parse and store one claimed page and drop it from the queue: the status of
    ``store_page``, or ``None`` when it failed. A failed page stays claimed, so it is retried
    after ``CLAIM_TIMEOUT``, up to ``MAX_ATTEMPTS`` times."""
    queued = session.get(QueuedPage, page_id)
    if queued is None:
        return None
    try:
        status, _ = store_page(session, queued.source_key, queued.link, queued.html)
        session.delete(queued)
        session.commit()
        return status
    except Exception as exc:
        session.rollback()
        log.exception("Parsing %s failed", queued.link)
        queued = session.get(QueuedPage, page_id)
        if queued is not None:
            queued.attempts += 1
            queued.last_error = f"{type(exc).__name__}: {exc}"[:2000]
            queued.claimed_at = datetime.now(UTC)  # retried once the claim times out
            if queued.attempts >= MAX_ATTEMPTS:
                log.error("Dropping %s from the queue after %d attempts", queued.link, queued.attempts)
                session.delete(queued)
            session.commit()
        return None


def drain(sessions: sessionmaker[Session], stop: threading.Event | None = None) -> int:
    """Process queued pages until the queue is empty (or ``stop`` is set). Returns how many
    were processed."""
    done = 0
    while stop is None or not stop.is_set():
        with sessions() as session:
            ids = claim(session)
            if not ids:
                return done
            for page_id in ids:
                process(session, page_id)
                done += 1
    return done


def run_worker(
    sessions: sessionmaker[Session],
    stop: threading.Event,
    wake: threading.Event | None = None,
    interval: float = POLL_INTERVAL,
) -> None:
    """Drain the queue, then wait for ``wake`` (set when a page is queued) or ``interval``,
    until ``stop`` is set."""
    wake = wake or threading.Event()
    while not stop.is_set():
        try:
            if processed := drain(sessions, stop):
                log.info("Parsed %d queued pages", processed)
        except Exception:
            log.exception("The parse worker failed; retrying")
        wake.wait(interval)
        wake.clear()
