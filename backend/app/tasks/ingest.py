"""Pulling the job feed (the scraper service) into the app, as background (RQ) jobs.

``ingest_postings`` is one feed sync:

0. Without a job repository (none chosen on the Jobs page nor set by the server,
   ``app.services.job_repository``) the sync stops: there is nothing to pull.
1. If the repository's address changed since the last sync (e.g. bundled -> managed), every
   cursor and posting id belongs to the old one: they are reset, so the new feed is read
   from its start (known links are skipped). Company ids need nothing: they are derived from
   the name, identically by every repository (``app.services.companies``).
2. The source list is mirrored (``sync_sources``).
3. Only the role categories the candidate opted in to are read
   (``app.services.job_categories``): with none chosen yet, or skipped, the sync stops here
   and no posting is ingested. Categories the repository does not offer (it changed) are
   left out. For every subscribed source (enabled, offered by the feed)
   and selected category, postings are paged from that pair's cursor, oldest first, so a
   newly selected category or source backfills on its own. Each posting whose link is new
   becomes a ``Job`` and a ``JobParseResult`` (already parsed, company resolved, enrichment
   included when the scraper has it); the page and the advanced cursor are committed together.
   Links are stored and compared normalized (``app.services.links.normalize_link``), so
   tracking parameters, a fragment and the like do not make a known job new.
4. The new jobs are queued for evaluation **newest first** on the low-priority feed queue
   (``app.queue.feed_queue_for``): after a long absence the freshest postings get scored
   before the backlog, and none of it holds up other tasks.

A ``ScrapeRun`` row records the sync, and the jobs reference it (``app.services.cleanup``
dates jobs by it). It runs on the scheduler's interval and on demand (``POST /api/feed/sync``);
scraping itself is configured on the scraper's config page.
"""

from __future__ import annotations

import logging
from datetime import UTC, datetime
from typing import Any

from pica_jobparse.text.company import COMPANY_KEY_VERSION
from rq import get_current_job
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import session_factory
from app.integrations.scraper import ScraperClient, ScraperError
from app.integrations.scraper.models import Posting
from app.models import FeedState, Job, JobParseResult, ScrapeRun, ScrapeSource
from app.services.companies import upsert_feed_company
from app.services.job_categories import CatalogueEntry, remember_catalogue, selected_categories
from app.services.job_repository import client_for, connection
from app.services.links import normalize_link
from app.services.sources import subscribed_sources, sync_sources

log = logging.getLogger(__name__)


def _state(session: Session, stream: str) -> FeedState:
    state = session.scalar(select(FeedState).where(FeedState.stream == stream))
    if state is None:
        state = FeedState(stream=stream, cursor=0)
        session.add(state)
    return state


def check_origin(session: Session, scraper_url: str) -> bool:
    """Remember ``scraper_url`` as the feed's origin; when it differs from the stored one,
    reset every cursor and posting id (they belong to the previous scraper). Returns whether
    a reset happened. Not committed."""
    origin = _state(session, FeedState.ORIGIN)
    # Compared normalized: an origin stored as written (trailing slash, blanks) is the same feed.
    known = (origin.value or "").strip().rstrip("/") or None
    reset = known is not None and known != scraper_url.strip().rstrip("/")
    if reset:
        log.warning("Job feed moved from %s to %s: resetting cursors and posting ids", origin.value, scraper_url)
        session.execute(update(FeedState).where(FeedState.stream != FeedState.ORIGIN).values(cursor=0, truncated_at=None))
        session.execute(update(JobParseResult).values(feed_posting_id=None))
    origin.value = scraper_url
    return reset


def _store(session: Session, posting: Posting, source: ScrapeSource, run: ScrapeRun) -> JobParseResult:
    # Company first: its lookup autoflushes, which must not meet a half-built job.
    company = upsert_feed_company(session, posting.company) if posting.company else None
    job = Job(link=normalize_link(posting.link), source=source, html=posting.html, scrape_run=run)
    enrichment = posting.enrichment
    result = JobParseResult(
        job=job,
        feed_posting_id=posting.id,
        title=(posting.title or "")[:512] or None,
        company=company,
        description=posting.description,
        salary=posting.salary,
        work_mode=posting.work_mode,
        technologies=enrichment.technologies if enrichment else None,
        interview_steps=enrichment.interview_steps if enrichment else None,
    )
    session.add_all([job, result])
    return result


def ingest_source(
    session: Session,
    client: ScraperClient,
    source: ScrapeSource,
    run: ScrapeRun,
    settings: Settings,
    category: str,
) -> tuple[list[tuple[datetime, JobParseResult]], int, int]:
    """Page one source's postings in one role category from their cursor. Returns ``(new
    results with their first-seen time, postings read, duplicates)``. Commits per page."""
    state = _state(session, FeedState.postings(source.key, category))
    new: list[tuple[datetime, JobParseResult]] = []
    read = duplicates = 0
    while True:
        page = client.postings_by_category(
            categories=[category],
            after=state.cursor,
            limit=settings.feed_page_size,
            sources=[source.key],
            include_html=settings.feed_include_html,
        )
        links = {p.link: normalize_link(p.link) for p in page.items}
        # The raw links too: jobs stored before links were normalized keep theirs as they were.
        candidates = {*links, *links.values()}
        known = set(session.scalars(select(Job.link).where(Job.link.in_(candidates)))) if candidates else set()
        for posting in page.items:
            read += 1
            link = links[posting.link]
            if link in known or posting.link in known:
                duplicates += 1
                continue
            known.add(link)
            new.append((posting.first_seen_at, _store(session, posting, source, run)))
        now = datetime.now(UTC)
        if page.truncated:
            state.truncated_at = now
        state.cursor = page.next_cursor
        state.last_sync_at = now
        session.commit()
        if len(page.items) < settings.feed_page_size:
            return new, read, duplicates


def _enqueue_newest_first(new: list[tuple[datetime, JobParseResult]]) -> list[str]:
    """Queue each new job's evaluation at the front of the feed queue, oldest first, so the
    newest ends up in front."""
    from app.tasks.parse.parse import enqueue_feed_evaluation  # parse imports the evaluate task

    ids = []
    for _, result in sorted(new, key=lambda item: item[0]):
        if (rq_id := enqueue_feed_evaluation(result)) is not None:
            ids.append(rq_id)
    return ids


def _check_company_keys(client: ScraperClient) -> None:
    """Warn when the scraper derives company ids with another ``company_key`` version than
    this app (its postings' companies would not meet the app's own names)."""
    theirs = client.meta().company_key_version
    if theirs is not None and theirs != COMPANY_KEY_VERSION:
        log.warning("Scraper company_key_version %s differs from the app's %s", theirs, COMPANY_KEY_VERSION)


def _current_rq_job_id() -> str | None:
    job = get_current_job()
    return job.id if job is not None else None


def ingest_postings(client: ScraperClient | None = None) -> dict[str, Any]:
    """One feed sync (see the module docstring). Returns::

        {
            "scrape_run_id": <id of the ScrapeRun row>,
            "sources": {"<key>": {"read": .., "new": .., "duplicates": ..}, ...},
            "count": <postings read>, "new": <jobs created>, "duplicates": <links already known>,
            "reset": <the feed origin changed>,
            "categories": [<role categories read>],
            "unknown_categories": [<selected ones the repository does not offer>],
            "skipped": <why nothing was read, e.g. no categories selected; else absent>,
            "evaluate_jobs": [<RQ job ids>],
        }

    A scraper failure is recorded on the ``origin`` feed state (shown in the UI) and
    re-raised, so the RQ job fails too.
    """
    settings = get_settings()
    with session_factory()() as session:
        conn = connection(session, settings)
        if conn.url is None:
            log.info("Feed sync skipped: no job repository is configured")
            return {"skipped": "no job repository configured", "count": 0, "new": 0, "duplicates": 0}
        client = client or client_for(conn, settings)
        reset = check_origin(session, conn.url)
        origin = _state(session, FeedState.ORIGIN)
        run = ScrapeRun(rq_job_id=_current_rq_job_id())
        session.add(run)
        session.commit()
        summary: dict[str, Any] = {"scrape_run_id": run.id, "sources": {}, "reset": reset}
        new: list[tuple[datetime, JobParseResult]] = []
        read = duplicates = 0
        try:
            _check_company_keys(client)
            sync_sources(session, client.sources())
            categories = selected_categories(session)
            if categories:
                offered = client.categories()
                remember_catalogue(session, conn.url, [CatalogueEntry(key=c.key, label=c.label) for c in offered])
                wanted = set(categories)
                summary["unknown_categories"] = sorted(wanted - {c.key for c in offered})
                categories = [c.key for c in offered if c.key in wanted]
            summary["categories"] = categories
            if not categories:
                summary["skipped"] = (
                    "the job repository offers none of the selected job categories"
                    if summary.get("unknown_categories")
                    else "no job categories selected"
                )
            for source in subscribed_sources(session) if categories else []:
                counts = summary["sources"].setdefault(source.key, {"read": 0, "new": 0, "duplicates": 0})
                for category in categories:
                    found, category_read, category_duplicates = ingest_source(
                        session, client, source, run, settings, category
                    )
                    counts["read"] += category_read
                    counts["new"] += len(found)
                    counts["duplicates"] += category_duplicates
                    new += found
                    read += category_read
                    duplicates += category_duplicates
        except ScraperError as exc:
            session.rollback()
            origin.last_error = str(exc)
            run.status, run.error = "failed", str(exc)
            run.finished_at = datetime.now(UTC)
            session.commit()
            raise
        origin.last_error = None
        origin.last_sync_at = datetime.now(UTC)
        run.status = "finished"
        run.scraped_count, run.new_count, run.duplicate_count = read, len(new), duplicates
        run.finished_at = datetime.now(UTC)
        session.commit()
        summary.update(count=read, new=len(new), duplicates=duplicates, evaluate_jobs=_enqueue_newest_first(new))
        log.info("Feed sync %d: %d read, %d new, %d duplicates", run.id, read, len(new), duplicates)
        return summary
