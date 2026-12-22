"""Engine and sessions of the repository's database (``JOB_REPOSITORY_DB``)."""

from __future__ import annotations

import logging
import shutil
from functools import lru_cache
from pathlib import Path

from pica_jobparse.text.role_category import OTHER
from sqlalchemy import Engine, create_engine, delete, event, inspect, select, text
from sqlalchemy.orm import Session, sessionmaker

from pica_job_repository.config import get_settings
from pica_job_repository.store import Base, PostingHtml, StoredPage, compress

log = logging.getLogger(__name__)

ADDED_COLUMNS = {"postings": {"role_category": "VARCHAR(32)", "role_category_raw": "TEXT"}}
"""Columns added to tables after they were first created. ``create_all`` creates missing
tables only, so a database from before the column gets it here (nullable, no data lost)."""
ADDED_INDEXES = {
    "ix_postings_role_category": ("postings", ("role_category",)),
    "ix_postings_source_company": ("postings", ("source_key", "company_key")),
}
"""Indexes added after the tables were first created: ``name -> (table, columns)``."""
MOVE_HTML_BATCH = 100
"""Postings whose page moves to ``posting_html`` per transaction: the freed space is reused
by the next batch, so the database file grows by about one batch, not by every page."""
WAL_SIZE_LIMIT = 64 * 1024 * 1024
"""Bytes the ``-wal`` file is cut back to after a checkpoint (it otherwise keeps its peak size)."""
VACUUM_MIN_FREE_PAGES = 1024
"""Free pages (about 4 MB) below which ``reclaim_space`` leaves the file as it is."""
VACUUM_STEP_PAGES = 2000
"""Pages ``reclaim_space`` gives back per transaction, so ingest waits only briefly."""


COMPRESS_BATCH = 100
"""Pages ``compress_legacy_pages`` moves per transaction."""


def make_engine(url: str) -> Engine:
    """SQLite (a file, one writer; the default) or any SQLAlchemy URL, such as Postgres
    (``postgresql+psycopg://...``, the ``postgres`` extra), which lets several API and worker
    processes share one database."""
    if not url.startswith("sqlite"):
        return create_engine(url, pool_pre_ping=True)
    engine = create_engine(url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_connection, _record):  # pragma: no cover - trivial
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=10000")
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute(f"PRAGMA journal_size_limit={WAL_SIZE_LIMIT}")
        cursor.close()

    return engine


@lru_cache
def get_engine() -> Engine:
    return make_engine(get_settings().db)


@lru_cache
def session_factory() -> sessionmaker[Session]:
    return sessionmaker(get_engine(), expire_on_commit=False)


def _add_missing_columns(engine: Engine) -> None:
    with engine.begin() as conn:
        tables = inspect(conn)
        for table, columns in ADDED_COLUMNS.items():
            present = {column["name"] for column in tables.get_columns(table)}
            for name, ddl in columns.items():
                if name not in present:
                    log.info("Adding column %s.%s", table, name)
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))
        present = {index["name"] for table in {t for t, _ in ADDED_INDEXES.values()} for index in tables.get_indexes(table)}
        for index, (table, columns) in ADDED_INDEXES.items():
            if index not in present:
                log.info("Creating index %s (one table scan; may take a while on a large database)", index)
                conn.execute(text(f"CREATE INDEX IF NOT EXISTS {index} ON {table} ({', '.join(columns)})"))


def _move_html_out(engine: Engine) -> None:
    """Move ``postings.html`` (databases from before ``posting_html``) into ``posting_html``,
    ``MOVE_HTML_BATCH`` postings per commit, then drop the column. Resumable: a restart
    mid-way carries on with the postings that still hold their page."""
    with engine.connect() as conn:
        if engine.dialect.name != "sqlite" or "html" not in {c["name"] for c in inspect(conn).get_columns("postings")}:
            return
    log.info("Moving stored pages to the posting_html table (once; may take minutes on a Raspberry Pi)")
    last, moved = 0, 0
    while True:
        with engine.begin() as conn:
            ids = list(
                conn.execute(
                    text("SELECT id FROM postings WHERE id > :last AND html IS NOT NULL ORDER BY id LIMIT :n"),
                    {"last": last, "n": MOVE_HTML_BATCH},
                ).scalars()
            )
            if not ids:
                break
            params = {f"id{n}": i for n, i in enumerate(ids)}
            in_ids = ", ".join(f":{name}" for name in params)
            conn.execute(
                text(
                    "INSERT OR IGNORE INTO posting_html (posting_id, html)"
                    f" SELECT id, html FROM postings WHERE id IN ({in_ids})"
                ),
                params,
            )
            conn.execute(text(f"UPDATE postings SET html = NULL WHERE id IN ({in_ids})"), params)
        last, moved = ids[-1], moved + len(ids)
        if moved % (MOVE_HTML_BATCH * 10) == 0:
            log.info("Moved %d stored pages", moved)
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE postings DROP COLUMN html"))
    log.info("Moved %d stored pages to posting_html", moved)


def init_db(engine: Engine | None = None) -> None:
    """Create the schema and add columns that newer versions brought (``ADDED_COLUMNS``). A
    database from before the split (the scraper's) is used as is: its ``runs`` table and
    ``postings.run_id`` column are simply ignored. Stored pages move out of ``postings``
    (``_move_html_out``). Parsed postings stored before role
    categories existed get ``"other"`` in one UPDATE: re-parsing every stored page on start
    takes too long and too much memory on a Raspberry Pi. Last, the file switches to
    incremental vacuum (``enable_incremental_vacuum``)."""
    engine = engine or get_engine()
    Base.metadata.create_all(engine)
    _add_missing_columns(engine)
    _move_html_out(engine)
    with engine.begin() as conn:
        done = conn.execute(
            text("UPDATE postings SET role_category = :other WHERE role_category IS NULL AND parse_error IS NULL"),
            {"other": OTHER},
        ).rowcount
    if done:
        log.info("Gave %d stored postings the role category %r", done, OTHER)
    enable_incremental_vacuum(engine)


def compress_legacy_pages(session: Session, batch: int = COMPRESS_BATCH) -> int:
    """Move the uncompressed pages of older versions (``posting_html``) to ``posting_pages``,
    compressed, ``batch`` per commit. Returns how many moved (0 once ``posting_html`` is
    empty). Run by the housekeeping pass, so startup does not wait on it."""
    moved = 0
    while rows := session.execute(select(PostingHtml.posting_id, PostingHtml.html).limit(batch)).all():
        ids = [posting_id for posting_id, _ in rows]
        done = set(session.scalars(select(StoredPage.posting_id).where(StoredPage.posting_id.in_(ids))))
        session.add_all(StoredPage(posting_id=i, html_z=compress(html)) for i, html in rows if i not in done)
        session.execute(delete(PostingHtml).where(PostingHtml.posting_id.in_(ids)))
        session.commit()
        moved += len(rows)
    if moved:
        log.info("Compressed %d stored pages", moved)
    return moved


def _sqlite_file(engine: Engine) -> Path | None:
    database = engine.url.database if engine.dialect.name == "sqlite" else None
    return Path(database) if database and database != ":memory:" else None


def enable_incremental_vacuum(engine: Engine) -> None:
    """Switch the SQLite file to ``auto_vacuum=INCREMENTAL``, so ``reclaim_space`` can give
    the pages of pruned postings back to the disk. A database created without it needs one
    full ``VACUUM`` (a rewrite of the file, about twice its size on disk while it runs).
    Never fails startup: a skipped or failed conversion is tried again at the next start."""
    path = _sqlite_file(engine)
    if path is None:
        return
    try:
        with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
            if conn.exec_driver_sql("PRAGMA auto_vacuum").scalar() == 2:
                return
            size = sum(p.stat().st_size for p in (path, Path(f"{path}-wal")) if p.exists())
            if shutil.disk_usage(path.parent).free < size:
                log.warning("Not enabling incremental vacuum: VACUUM needs %d MB free next to %s", size >> 20, path)
                return
            log.info("Enabling incremental vacuum (once; may take minutes on a Raspberry Pi)")
            conn.exec_driver_sql("PRAGMA auto_vacuum=INCREMENTAL")
            conn.exec_driver_sql("VACUUM")
            log.info("Incremental vacuum enabled")
    except Exception:
        log.warning("Enabling incremental vacuum failed; retrying at the next start", exc_info=True)


def reclaim_space(engine: Engine, min_free_pages: int = VACUUM_MIN_FREE_PAGES) -> int:
    """Give free pages back to the disk (``incremental_vacuum``, ``VACUUM_STEP_PAGES`` per
    transaction) and truncate the WAL, once at least ``min_free_pages`` are free. Returns
    the number of pages given back (0 off SQLite or without incremental vacuum)."""
    if _sqlite_file(engine) is None:
        return 0
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
        if conn.exec_driver_sql("PRAGMA auto_vacuum").scalar() != 2:
            return 0
        free = conn.exec_driver_sql("PRAGMA freelist_count").scalar() or 0
        if free < min_free_pages:
            return 0
        cursor = conn.connection.cursor()
        try:
            for _ in range(free // VACUUM_STEP_PAGES + 1):
                # Each step of the statement frees one page (an empty row) and SQLAlchemy
                # would stop at the first: fetch them all on the DB-API cursor.
                cursor.execute(f"PRAGMA incremental_vacuum({VACUUM_STEP_PAGES})")
                cursor.fetchall()
        finally:
            cursor.close()
        freed = free - (conn.exec_driver_sql("PRAGMA freelist_count").scalar() or 0)
        conn.exec_driver_sql("PRAGMA wal_checkpoint(TRUNCATE)").fetchall()
    log.info("Gave %d free pages back to the disk", freed)
    return freed
