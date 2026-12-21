"""The daily cleanup (``app.services.cleanup``) and giving the freed space back (``app.db``)."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app import models
from app.db import enable_incremental_vacuum, make_engine, reclaim_space
from app.services.cleanup import cleanup_old_jobs
from app.tasks.cleanup import cleanup_old_jobs as cleanup_task
from tests.conftest import ensure_source

NOW = datetime(2026, 6, 1, tzinfo=UTC)
OLD = NOW - timedelta(days=60)
CUTOFF = NOW - timedelta(days=45)


def _run(session, started_at, status="finished") -> models.ScrapeRun:
    run = models.ScrapeRun(started_at=started_at, status=status)
    session.add(run)
    session.flush()
    return run


def _job(session, run, n) -> models.Job:
    job = models.Job(link=f"https://example.com/jobs/{n}", source=ensure_source(session), scrape_run=run)
    session.add(job)
    session.flush()
    return job


def test_old_scrape_runs_without_jobs_are_deleted(db_session):
    old_empty = _run(db_session, OLD)
    old_running = _run(db_session, OLD, status="running")
    recent = _run(db_session, NOW)
    old_with_job = _run(db_session, OLD)
    _job(db_session, old_with_job, 1)  # deleted by this cleanup, then its run goes too
    db_session.commit()
    ids = {name: run.id for name, run in locals().items() if isinstance(run, models.ScrapeRun)}

    dry = cleanup_old_jobs(db_session, CUTOFF, dry_run=True)
    assert (dry.jobs_deleted, dry.scrape_runs_deleted) == (1, 1)  # the job is still there

    summary = cleanup_old_jobs(db_session, CUTOFF)
    assert (summary.jobs_deleted, summary.scrape_runs_deleted) == (1, 2)
    left = set(db_session.scalars(select(models.ScrapeRun.id)))
    assert left == {ids["old_running"], ids["recent"]}


def test_a_protected_job_keeps_its_scrape_run(db_session):
    run = _run(db_session, OLD)
    job = _job(db_session, run, 1)
    result = models.JobParseResult(job=job, parsed_at=OLD)
    db_session.add(result)
    db_session.flush()
    db_session.add(models.Application(job_parse_result_id=result.id))
    db_session.commit()

    summary = cleanup_old_jobs(db_session, CUTOFF)

    assert summary.scrape_runs_deleted == 0
    assert db_session.get(models.ScrapeRun, run.id) is not None


def _fill_and_delete(engine, rows: int = 400) -> None:
    with engine.begin() as conn:
        conn.exec_driver_sql("CREATE TABLE IF NOT EXISTS filler (data BLOB)")
        for _ in range(rows):
            conn.exec_driver_sql("INSERT INTO filler VALUES (randomblob(16000))")
    with engine.begin() as conn:
        conn.exec_driver_sql("DELETE FROM filler")


def _pragma(engine, name: str) -> int:
    with engine.connect() as conn:
        return conn.exec_driver_sql(f"PRAGMA {name}").scalar()


def test_an_existing_database_is_switched_to_incremental_vacuum(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    _fill_and_delete(engine, rows=10)
    assert _pragma(engine, "auto_vacuum") == 0

    enable_incremental_vacuum(engine)
    enable_incremental_vacuum(engine)  # a no-op the second time

    assert _pragma(engine, "auto_vacuum") == 2


def test_reclaim_space_gives_free_pages_back(tmp_path):
    path = tmp_path / "data.db"
    engine = make_engine(f"sqlite:///{path}")
    enable_incremental_vacuum(engine)
    _fill_and_delete(engine)
    assert reclaim_space(engine, min_free_pages=10**9) == 0  # below the threshold: left alone
    with engine.connect() as conn:
        conn.exec_driver_sql("PRAGMA wal_checkpoint(TRUNCATE)")
    size = path.stat().st_size

    freed = reclaim_space(engine)

    assert freed > 1000
    assert _pragma(engine, "freelist_count") == 0
    assert path.stat().st_size < size // 2
    assert not path.with_name("data.db-wal").stat().st_size


def test_reclaim_space_needs_incremental_vacuum(tmp_path):
    engine = make_engine(f"sqlite:///{tmp_path / 'plain.db'}")
    _fill_and_delete(engine)
    assert reclaim_space(engine) == 0


@pytest.mark.usefixtures("engine")
def test_cleanup_task_reports_the_freed_pages():
    summary = cleanup_task(45)
    assert summary["pages_freed"] == 0  # a fresh database has nothing to give back
    assert summary["scrape_runs_deleted"] == 0
