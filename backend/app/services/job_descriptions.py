"""Fetching a cleared job description back from the job repository.

The daily cleanup (``app.services.cleanup.clear_descriptions``) drops the description of
feed jobs nobody is likely to look at again, to keep the database small. Whatever needs the
text afterwards (re-scoring, the job's page, an application or a CV) calls
:func:`restore_description` first, which fetches it again by ``feed_posting_id`` and stores
it. Once the repository has pruned the posting it cannot come back: the job stays without one.
"""

from __future__ import annotations

import logging

from sqlalchemy import update
from sqlalchemy.orm import Session

from app.integrations.scraper import ScraperClient, ScraperError
from app.models import JobParseResult
from app.services.job_repository import scraper_for

log = logging.getLogger(__name__)


def restore_description(session: Session, parsed: JobParseResult, client: ScraperClient | None = None) -> bool:
    """Fetch and store ``parsed.description`` when it was cleared, and commit. Returns
    whether the description is there now (``True`` when it was never cleared). A
    repository that is down or has pruned the posting is logged, not raised."""
    if not parsed.description_cleared:
        return True
    if parsed.feed_posting_id is None:
        return False
    try:
        posting = (client or scraper_for(session)).posting(parsed.feed_posting_id)
    except ScraperError as exc:
        log.info("Could not fetch back the description of job %d: %s", parsed.job_id, exc)
        return False
    # A Core UPDATE that names parsed_at keeps it: its onupdate would make an old job look fresh.
    session.execute(
        update(JobParseResult)
        .where(JobParseResult.id == parsed.id)
        .values(description=posting.description, description_cleared=False, parsed_at=JobParseResult.parsed_at)
    )
    session.commit()
    session.refresh(parsed)
    return True
