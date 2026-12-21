"""Delete old ``jobs``, ``job_parse_results`` and ``scrape_runs`` rows: the daily
``app.tasks.cleanup`` run (which then gives the freed space back, ``app.db.reclaim_space``).

Records created before ``older_than`` are deleted:

* ``job_parse_results`` whose ``parsed_at`` is older than the cut-off.
* ``jobs`` whose discovering scrape run (``scrape_runs.started_at``) is older than the
  cut-off. Jobs have no own timestamp, so jobs without a scrape run are left alone.
* ``scrape_runs`` (feed syncs) older than the cut-off that no job references any more
  (target ``"all"`` only; a run still ``running`` is kept).

Deleting a job cascades (FK ``ON DELETE CASCADE``) to its parse result, pending parse
runs, evaluations and generated CVs. Protected jobs are never deleted, and neither are
their parse results: jobs with a generated CV or an application, and jobs with an evaluation whose
``match_probability`` is at or above ``settings.relevant_job_threshold``.

The same run also clears the descriptions of the feed jobs that stay but are unlikely to be
read again (see :func:`clear_descriptions`); ``app.services.job_descriptions`` fetches one back
from the job repository when it is needed after all.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import ColumnElement, delete, exists, func, select, update
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Application, GeneratedCV, Job, JobEvaluation, JobParseResult, ScrapeRun
from app.tasks.evaluate.evaluate import recent_scored

Target = Literal["all", "jobs", "job_parse_results", "descriptions"]


@dataclass
class CleanupSummary:
    older_than: datetime
    dry_run: bool
    jobs_deleted: int
    job_parse_results_deleted: int
    scrape_runs_deleted: int = 0
    descriptions_cleared: int = 0


def _protected_result_ids(threshold: float):
    """Parse results the user acted on or that scored as relevant: a generated CV, an
    application, or an evaluation at or above ``threshold``."""
    return select(GeneratedCV.job_parse_result_id).union(
        select(Application.job_parse_result_id),
        select(JobEvaluation.job_parse_result_id).where(JobEvaluation.match_probability >= threshold),
    )


def clearable_descriptions(threshold: float, keep_recent: int) -> ColumnElement[bool]:
    """Parse results whose description can be dropped: feed jobs (fetched back by
    ``feed_posting_id``) that were scored, are not among the ``keep_recent`` newest scored jobs
    (``Settings.rescore_recent_limit``, the "Re-score last N jobs" button), and are not
    protected (no application or CV, no score at or above ``threshold``)."""
    recent = recent_scored(keep_recent).with_only_columns(JobParseResult.id)
    return (
        JobParseResult.feed_posting_id.is_not(None)
        & JobParseResult.description.is_not(None)
        & JobParseResult.id.in_(select(JobEvaluation.job_parse_result_id))
        & JobParseResult.id.not_in(recent)
        & JobParseResult.id.not_in(_protected_result_ids(threshold))
    )


def clear_descriptions(session: Session, threshold: float, keep_recent: int, dry_run: bool = False) -> int:
    """Drop the descriptions :func:`clearable_descriptions` selects and flag them
    ``description_cleared``. Returns how many (would be) cleared; the caller commits."""
    where = clearable_descriptions(threshold, keep_recent)
    if dry_run:
        return session.scalar(select(func.count()).select_from(JobParseResult).where(where)) or 0
    # parsed_at is named so its onupdate does not make the job look freshly parsed.
    stmt = (
        update(JobParseResult)
        .where(where)
        .values(description=None, description_cleared=True, parsed_at=JobParseResult.parsed_at)
        .execution_options(synchronize_session=False)
    )
    return session.execute(stmt).rowcount


def cleanup_old_jobs(
    session: Session,
    older_than: datetime,
    target: Target = "all",
    dry_run: bool = False,
    relevant_job_threshold: float | None = None,
) -> CleanupSummary:
    if older_than.tzinfo is None:
        older_than = older_than.replace(tzinfo=UTC)
    settings = get_settings()
    threshold = settings.relevant_job_threshold if relevant_job_threshold is None else relevant_job_threshold

    protected_result_ids = _protected_result_ids(threshold)
    protected_job_ids = select(JobParseResult.job_id).where(JobParseResult.id.in_(protected_result_ids))
    old_job_ids = select(Job.id).join(ScrapeRun, Job.scrape_run_id == ScrapeRun.id).where(ScrapeRun.started_at < older_than)

    def _run(model, where) -> int:
        if dry_run:
            return session.scalar(select(func.count()).select_from(model).where(where)) or 0
        return session.execute(delete(model).where(where).execution_options(synchronize_session=False)).rowcount

    results_deleted = 0
    jobs_deleted = 0
    if target in ("all", "job_parse_results"):
        results_deleted = _run(
            JobParseResult,
            (JobParseResult.parsed_at < older_than) & JobParseResult.id.not_in(protected_result_ids),
        )
    if target in ("all", "jobs"):
        jobs_deleted = _run(Job, Job.id.in_(old_job_ids) & Job.id.not_in(protected_job_ids))
    runs_deleted = 0
    if target == "all":
        # On a dry run the jobs above are still there, so this counts the runs that are
        # already empty only.
        runs_deleted = _run(
            ScrapeRun,
            (ScrapeRun.started_at < older_than)
            & (ScrapeRun.status != "running")
            & ~exists().where(Job.scrape_run_id == ScrapeRun.id),
        )
    descriptions_cleared = 0
    if target in ("all", "descriptions"):
        descriptions_cleared = clear_descriptions(session, threshold, settings.rescore_recent_limit, dry_run)

    if not dry_run:
        session.commit()
    return CleanupSummary(older_than, dry_run, jobs_deleted, results_deleted, runs_deleted, descriptions_cleared)
