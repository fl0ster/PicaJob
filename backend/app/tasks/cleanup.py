"""``cleanup_old_jobs``: RQ task the scheduler enqueues daily (see ``app.scheduler``)."""

from __future__ import annotations

from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from typing import Any

from app.db import get_engine, reclaim_space, session_factory
from app.services.cleanup import cleanup_old_jobs as _cleanup


def cleanup_old_jobs(max_age_days: int) -> dict[str, Any]:
    """Delete unprotected jobs / parse results older than ``max_age_days`` days (and the
    feed syncs left without jobs), clear the descriptions of the feed jobs unlikely to be read
    again, then give the freed space back to the disk."""
    older_than = datetime.now(UTC) - timedelta(days=max_age_days)
    with session_factory()() as session:
        summary = asdict(_cleanup(session, older_than))
    summary["older_than"] = summary["older_than"].isoformat()
    summary["pages_freed"] = reclaim_space(get_engine())
    return summary
