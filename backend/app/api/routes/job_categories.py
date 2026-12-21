"""The role categories of the job feed the candidate opts in to (``app.services.job_categories``).

``GET /api/job-categories`` lists the categories the job repository offers (its own list, so
it follows the repository chosen on the Jobs page; the last one seen while it is down), each
with its posting count, its fit score for the candidate (``null`` without a work history) and
the current selection (``null`` = never chosen: the Jobs page asks first). The first call
after the work history, the matching preferences or the category list changed asks Jev for
the scores, so it can take a few seconds; later calls use the cache. Without a repository
there are no categories (``repository_configured`` is false).

``PUT /api/job-categories`` saves the selection (``[]`` = skip: no jobs are ingested). Newly
selected categories start a feed sync right away, so their jobs arrive without waiting for
the scheduler.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, StringConstraints
from rq import Queue
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.db import get_session
from app.integrations.scraper import ScraperClient, ScraperError, get_scraper
from app.queue import get_queue
from app.scheduler.feed import enqueue_feed_sync
from app.services.job_categories import (
    CatalogueEntry,
    CategoryScores,
    cached_catalogue,
    category_scores,
    get_category_settings,
    remember_catalogue,
    save_selection,
    shown_selection,
)
from app.services.job_repository import connection
from app.services.openrouter import OpenRouterService, get_openrouter

router = APIRouter()
log = logging.getLogger(__name__)

CategoryKey = Annotated[str, StringConstraints(min_length=1, max_length=64)]


class CategoryOut(BaseModel):
    key: str
    label: str
    count: int | None = None
    """Postings in the job repository; ``None`` when it could not be reached."""
    score: float | None = None
    """Probability (0-1) that the category fits the candidate; ``None`` without a work history."""


class JobCategoriesOut(BaseModel):
    categories: list[CategoryOut]
    """Every category the repository offers, in its order (the page sorts them)."""
    selected: list[str] | None
    """Opted-in categories; ``None`` = never chosen, ``[]`` = skipped."""
    has_work_history: bool
    repository_configured: bool = True
    """A job repository is chosen; without one there are no categories to pick."""
    repository_error: str | None = None
    """Why the repository could not be asked just now (its last list is shown, if any)."""
    score_error: str | None = None
    """Why the scores are missing although there is a work history (the LLM call failed)."""
    sync_job_id: str | None = None
    """The feed sync started by a ``PUT`` that added categories."""


class JobCategoriesIn(BaseModel):
    selected: list[CategoryKey] = Field(max_length=200)


@dataclass
class Catalogue:
    configured: bool
    entries: list[CatalogueEntry] | None
    """``None`` = unknown (the repository is down and was never reached)."""
    counts: dict[str, int]
    error: str | None = None


def _catalogue(session: Session, settings: Settings, scraper: ScraperClient) -> Catalogue:
    """The categories the current repository offers: asked now, else as last seen."""
    conn = connection(session, settings)
    if conn.url is None:
        return Catalogue(configured=False, entries=[], counts={})
    try:
        live = scraper.categories()
    except ScraperError as exc:
        log.info("Job categories from the cache: %s", exc)
        return Catalogue(configured=True, entries=cached_catalogue(session, conn.url), counts={}, error=str(exc))
    entries = [CatalogueEntry(key=c.key, label=c.label) for c in live]
    remember_catalogue(session, conn.url, entries)
    return Catalogue(configured=True, entries=entries, counts={c.key: c.count for c in live})


def _out(session: Session, catalogue: Catalogue, scores: CategoryScores) -> JobCategoriesOut:
    entries = catalogue.entries or []
    values = scores.scores or {}
    offered = [e.key for e in catalogue.entries] if catalogue.entries is not None else None
    return JobCategoriesOut(
        categories=[
            CategoryOut(key=e.key, label=e.label, count=catalogue.counts.get(e.key), score=values.get(e.key))
            for e in entries
        ],
        selected=shown_selection(get_category_settings(session).selected, offered),
        has_work_history=scores.has_work_history,
        repository_configured=catalogue.configured,
        repository_error=catalogue.error,
        score_error=scores.error,
    )


@router.get("", response_model=JobCategoriesOut)
def get_job_categories(
    session: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    scraper: Annotated[ScraperClient, Depends(get_scraper)],
    ai_service: Annotated[OpenRouterService, Depends(get_openrouter)],
) -> JobCategoriesOut:
    catalogue = _catalogue(session, settings, scraper)
    return _out(session, catalogue, category_scores(session, ai_service, catalogue.entries or []))


@router.put("", response_model=JobCategoriesOut)
def put_job_categories(
    payload: JobCategoriesIn,
    session: Annotated[Session, Depends(get_session)],
    scraper: Annotated[ScraperClient, Depends(get_scraper)],
    settings: Annotated[Settings, Depends(get_settings)],
    queue: Annotated[Queue, Depends(get_queue)],
) -> JobCategoriesOut:
    """Save the selection; ingest the newly selected categories now."""
    catalogue = _catalogue(session, settings, scraper)
    if payload.selected and not catalogue.configured:
        raise HTTPException(status.HTTP_409_CONFLICT, "No job repository is set up: choose one on the Jobs page first")
    offered = [e.key for e in catalogue.entries] if catalogue.entries is not None else None
    if payload.selected and offered is not None and not set(payload.selected) & set(offered):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The job repository offers none of these categories")
    _, added = save_selection(session, list(payload.selected), offered)
    out = _out(session, catalogue, category_scores(session, None, catalogue.entries or []))
    if added:
        job, _ = enqueue_feed_sync(queue, settings, at_front=True)
        out.sync_job_id = job.id
    return out
