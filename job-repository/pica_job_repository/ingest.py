"""What the scraper pushes (``/v1/ingest``): source status, the links a listing showed and
raw job pages. A pushed page is only queued (``enqueue``); the worker (``worker``) parses,
deduplicates, gives it a company and stores it as ``Posting`` (``store_page``), so the
scraper's request never waits on parsing.

Dedupe: a link already stored is known (its ``last_seen_at`` is refreshed, which keeps it
from being pruned while it is still listed); so is the same offer under another link of the
same source (link domain + title + company key), which some boards publish once per location.
"""

from __future__ import annotations

import logging
import re
from datetime import UTC, datetime
from types import ModuleType
from typing import Any
from urllib.parse import urlparse

from pica_jobparse.text.company import company_key
from pica_jobsources import generic
from pica_jobsources.parse import parse_page
from pica_jobsources.sources import load_source
from sqlalchemy import Select, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from pica_job_repository.companies import company_for
from pica_job_repository.store import Posting, QueuedPage, Source, State, StoredPage, compress

log = logging.getLogger(__name__)

FEED_LOCK = 0x70696361
"""Postgres advisory lock held from a posting's insert to its commit. Ids come from a sequence
there, and two transactions could commit them out of order: a feed reader would then move
its cursor past the id that commits last and never see it. SQLite has one writer anyway."""


def normalize_title(title: str | None) -> str:
    """Title as compared for duplicates: whitespace collapsed, lowercased."""
    return re.sub(r"\s+", " ", title or "").strip().lower()


def link_domain(link: str) -> str:
    """Domain of ``link``, lowercased and without a leading ``www.``."""
    return urlparse(link).netloc.lower().removeprefix("www.")


def _module(key: str) -> ModuleType:
    """The source's module, or the generic parser when this repository does not have it."""
    try:
        return load_source(key)
    except Exception:  # noqa: BLE001 - unknown or broken here (e.g. a scraper-only drop-in)
        return generic


def _source(session: Session, key: str) -> Source:
    row = session.get(Source, key)
    if row is None:  # a posting before the scraper reported the source
        row = Source(key=key, name=key, consecutive_failures=0, enabled=True)
        session.add(row)
        session.flush()
    return row


def upsert_source(session: Session, key: str, status: dict[str, Any]) -> Source:
    """Store the scraper's view of source ``key``. Commits."""
    row = _source(session, key)
    for name, value in status.items():
        setattr(row, name, value)
    session.commit()
    return row


def _set_state(session: Session, key: str, value: str) -> None:
    row = session.get(State, key)
    if row is None:
        session.add(State(key=key, value=value))
    else:
        row.value = value


def seen(session: Session, key: str, links: list[str]) -> list[str]:
    """The links of a listing that are neither stored nor queued; the stored ones are marked
    seen now. Records the time (``State.LAST_INGEST_AT``, for ``/healthz``). Commits.
    (Postings past retention are pruned in the background, see ``feed.run_pruner``.)"""
    links = list(dict.fromkeys(links))
    now = datetime.now(UTC)
    known = set(session.scalars(select(Posting.link).where(Posting.link.in_(links)))) if links else set()
    if known:
        session.execute(update(Posting).where(Posting.link.in_(known)).values(last_seen_at=now))
    queued = set(session.scalars(select(QueuedPage.link).where(QueuedPage.link.in_(links)))) if links else set()
    _set_state(session, State.LAST_INGEST_AT, now.isoformat())
    session.commit()
    return [link for link in links if link not in known and link not in queued]


def enqueue(session: Session, key: str, link: str, html: str) -> tuple[str, int | None]:
    """Queue one raw job page for the worker: ``("queued", None)``, or ``("known", id)`` when
    the link is stored already (its ``last_seen_at`` is refreshed). A link already queued
    stays queued once. Commits."""
    existing_id = session.scalar(select(Posting.id).where(Posting.link == link))
    if existing_id is not None:
        session.execute(update(Posting).where(Posting.id == existing_id).values(last_seen_at=datetime.now(UTC)))
        session.commit()
        return "known", existing_id
    if session.scalar(select(QueuedPage.id).where(QueuedPage.link == link)) is None:
        session.add(QueuedPage(source_key=key, link=link, html_z=compress(html)))
        try:
            session.commit()
        except IntegrityError:  # the same link, queued by a concurrent push
            session.rollback()
    return "queued", None


def same_company_offers(key: str, ckey: str) -> Select:
    """Link and title of the stored postings of source ``key`` and company ``ckey`` (served
    by ``ix_postings_source_company``)."""
    return select(Posting.link, Posting.title).where(Posting.source_key == key, Posting.company_key == ckey)


def ingest_posting(session: Session, key: str, link: str, html: str) -> tuple[str, int | None]:
    """``store_page``, then commit."""
    result = store_page(session, key, link, html)
    session.commit()
    return result


def store_page(session: Session, key: str, link: str, html: str) -> tuple[str, int | None]:
    """Parse and store one raw job page: ``("new" | "known" | "duplicate", posting id)``.
    The source's own module parses it when this repository has it, else the generic parser.
    A page that cannot be parsed is stored with ``parse_error`` (so it is not pushed again)
    but never served. Does not commit (the worker deletes the queued page in the same
    transaction); a new posting holds ``FEED_LOCK`` until then on Postgres."""
    existing_id = session.scalar(select(Posting.id).where(Posting.link == link))
    if existing_id is not None:
        session.execute(update(Posting).where(Posting.id == existing_id).values(last_seen_at=datetime.now(UTC)))
        return "known", existing_id
    page = parse_page(_module(key), html)
    ckey = company_key(page.company) if page.error is None else None
    title = normalize_title(page.title)
    if ckey is not None and title:
        same_company = session.execute(same_company_offers(key, ckey))
        if any(link_domain(other) == link_domain(link) and normalize_title(t) == title for other, t in same_company):
            log.info("Skipping duplicate offer %r: %s", (title, ckey), link)
            return "duplicate", None
    if session.get_bind().dialect.name == "postgresql":
        session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": FEED_LOCK})
    _source(session, key)
    company = company_for(session, page.company) if ckey is not None else None
    now = datetime.now(UTC)
    posting = Posting(
        source_key=key,
        link=link,
        page=StoredPage.of(html),
        title=page.title or None,
        company_raw=page.company or None,
        company_key=company.key if company else None,
        description=page.description or None,
        salary=page.salary,
        work_mode=page.work_mode,
        role_category=page.role_category,
        role_category_raw=page.role_category_raw or None,
        parse_error=page.error,
        first_seen_at=now,
        last_seen_at=now,
    )
    session.add(posting)
    session.flush()
    return "new", posting.id
