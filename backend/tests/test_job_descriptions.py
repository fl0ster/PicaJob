"""Clearing the descriptions of feed jobs nobody is likely to read again (the daily cleanup),
and fetching one back from the job repository when it is needed after all."""

import importlib
from datetime import UTC, datetime

import httpx
from sqlalchemy import select

from app import models
from app.config import get_settings
from app.db import session_factory
from app.services.cleanup import cleanup_old_jobs
from tests.conftest import ensure_source
from tests.test_evaluate_task import _decision, requests_seen, task_engine  # noqa: F401 - fixtures

evaluate_task = importlib.import_module("app.tasks.evaluate.evaluate")

LONG_AGO = datetime(2000, 1, 1, tzinfo=UTC)
PARSED_AT = datetime(2026, 11, 1, tzinfo=UTC)


def _job(session, i: int, *, feed: bool = True, score: float | None = 0.1, profile=None, **fields):
    job = models.Job(link=f"https://example.com/jobs/{i}", source=ensure_source(session))
    parsed = models.JobParseResult(
        job=job,
        **{
            "title": f"Job {i}",
            "description": f"Description {i}",
            "feed_posting_id": i if feed else None,
            "parsed_at": PARSED_AT,
        }
        | fields,
    )
    session.add_all([job, parsed])
    session.flush()
    if score is not None:
        session.add(models.JobEvaluation(job_parse_result=parsed, candidate_profile=profile, match_probability=score))
        session.flush()
    return parsed


def test_cleanup_clears_only_old_unpromising_feed_jobs(db_session, monkeypatch):
    monkeypatch.setenv("RESCORE_RECENT_LIMIT", "1")
    get_settings.cache_clear()
    profile = models.CandidateProfile(content="dev")
    db_session.add(profile)
    db_session.flush()
    applied = _job(db_session, 1, profile=profile)
    evaluation = db_session.scalar(select(models.JobEvaluation).filter_by(job_parse_result_id=applied.id))
    db_session.add(models.Application(job_parse_result_id=applied.id, job_evaluation_id=evaluation.id))
    unpromising = _job(db_session, 2, profile=profile)
    _job(db_session, 3, profile=profile, score=0.9)  # relevant
    _job(db_session, 4, score=None)  # not scored yet
    _job(db_session, 5, profile=profile, feed=False)  # manual: nothing to fetch it back from
    _job(db_session, 6, profile=profile)  # the newest scored: "Re-score last N jobs" reads it
    db_session.commit()

    dry = cleanup_old_jobs(db_session, LONG_AGO, dry_run=True, relevant_job_threshold=0.6)
    assert dry.descriptions_cleared == 1 and dry.jobs_deleted == 0
    summary = cleanup_old_jobs(db_session, LONG_AGO, relevant_job_threshold=0.6)
    assert summary.descriptions_cleared == 1

    db_session.expire_all()
    rows = db_session.scalars(select(models.JobParseResult).order_by(models.JobParseResult.id)).all()
    cleared = [r.id for r in rows if r.description_cleared]
    assert cleared == [unpromising.id]
    assert [r.description for r in rows if r.description is None] == [None]
    assert all(r.parsed_at.replace(tzinfo=UTC) == PARSED_AT for r in rows)
    # A second run finds nothing more.
    assert cleanup_old_jobs(db_session, LONG_AGO, relevant_job_threshold=0.6).descriptions_cleared == 0


def _cleared(session, posting_id: int) -> models.JobParseResult:
    parsed = _job(session, posting_id, score=None, description=None, description_cleared=True)
    session.commit()
    return parsed


def test_job_page_fetches_a_cleared_description_back(client, db_session, scraper):
    posting = scraper.add_posting(description="Fetched back from the repository.")
    parsed = _cleared(db_session, posting.id)
    pruned = _cleared(db_session, posting.id + 1)

    assert client.get(f"/api/jobs/{parsed.job_id}").json()["description"] == "Fetched back from the repository."
    db_session.expire_all()
    assert parsed.description == "Fetched back from the repository." and not parsed.description_cleared
    assert parsed.parsed_at.replace(tzinfo=UTC) == PARSED_AT

    # Pruned by the repository meanwhile: shown without one, and tried again next time.
    assert client.get(f"/api/jobs/{pruned.job_id}").json()["description"] is None
    db_session.expire_all()
    assert pruned.description_cleared
    assert [name for name, _ in scraper.calls] == ["posting", "posting"]


def test_rescoring_fetches_a_cleared_description_back(task_engine, requests_seen, scraper, monkeypatch):  # noqa: F811
    monkeypatch.setattr("app.services.job_descriptions.scraper_for", lambda session: scraper)
    posting = scraper.add_posting(description="Needs Unity, fetched back.")
    with session_factory(task_engine)() as session:
        session.add(models.CandidateProfile(content="Senior Unity developer"))
        parsed_id = _cleared(session, posting.id).id
    task_engine.set_handler(lambda req: httpx.Response(200, json=_decision(0.4)))

    assert evaluate_task.rescore_parse_results([parsed_id])["evaluated"] == 1
    assert b"Needs Unity, fetched back." in requests_seen[0].read()
