"""SQLAlchemy engine / session shared by the API and the workers.

The schema is managed by Alembic (``app/migrations``): ``init_db()`` upgrades the database
to the latest revision at API, worker and scheduler startup. Every change to ``app.models``
needs a new revision (``alembic revision --autogenerate -m "..."`` from ``backend/``).
"""

from __future__ import annotations

import fcntl
import logging
import os
import shutil
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import (
    JSON,
    Boolean,
    Column,
    Connection,
    DateTime,
    Dialect,
    Engine,
    TypeDecorator,
    create_engine,
    event,
    inspect,
)
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

log = logging.getLogger(__name__)

MIGRATIONS_DIR = Path(__file__).parent / "migrations"

WAL_SIZE_LIMIT = 64 * 1024 * 1024
"""Bytes the ``-wal`` file is cut back to after a checkpoint (it otherwise keeps its peak size)."""
VACUUM_MIN_FREE_PAGES = 1024
"""Free pages (about 4 MB) below which ``reclaim_space`` leaves the file as it is."""
VACUUM_STEP_PAGES = 2000
"""Pages ``reclaim_space`` gives back per transaction, so other writers wait only briefly."""

_extra_version_locations: list[Path] = []


def add_version_location(path: Path) -> None:
    """Also run the Alembic revisions in ``path``: a separate branch whose first revision
    ``depends_on`` one of ours (a deployment's own tables). ``init_db`` upgrades every head."""
    if path not in _extra_version_locations:
        _extra_version_locations.append(path)


class Base(DeclarativeBase):
    pass


class UtcDateTime(TypeDecorator):
    """``DateTime(timezone=True)`` that always comes back aware, in UTC.

    SQLite stores no offset and hands the value back naive, so the API sent bare
    ``2026-01-01T10:00:00`` timestamps, which a browser reads as local time. Stored as
    before (no migration); a naive value written is taken to be UTC, an aware one is
    converted to it. Migrations render it as plain ``sa.DateTime(timezone=True)``
    (``migrations/env.py``)."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return _as_utc(value)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return _as_utc(value)


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def render_item(kind: str, obj: object, autogen_context: object) -> str | bool:
    """Alembic ``render_item`` (``migrations/env.py``): autogenerate writes ``UtcDateTime``
    columns as the type they are stored as, so migrations never import the app."""
    if kind == "type" and isinstance(obj, UtcDateTime):
        return "sa.DateTime(timezone=True)"
    return False


def make_engine(database_url: str) -> Engine:
    if database_url.startswith("sqlite"):
        connect_args = {"check_same_thread": False}
    elif database_url.startswith("postgresql"):
        connect_args = {"options": "-c timezone=UTC"}  # timestamps come back in UTC, as on SQLite
    else:
        connect_args = {}
    engine = create_engine(database_url, connect_args=connect_args)
    if database_url.startswith("sqlite"):

        @event.listens_for(engine, "connect")
        def _sqlite_pragmas(dbapi_connection, _record) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute(f"PRAGMA journal_size_limit={WAL_SIZE_LIMIT}")
            cursor.close()

    return engine


@lru_cache
def get_engine() -> Engine:
    return make_engine(get_settings().database_url)


def init_db(engine: Engine | None = None) -> None:
    """Bring the database up to the latest Alembic revision (creating it when empty).

    Run at API, worker and scheduler startup; the three may start together, so on SQLite
    the upgrade holds an exclusive lock on a file next to the database, on Postgres an
    advisory lock (released with the transaction)."""
    engine = engine or get_engine()
    with _migration_lock(engine), engine.connect() as connection:
        try:
            postgres = connection.dialect.name == "postgresql"
            if postgres:
                connection.exec_driver_sql("SELECT pg_advisory_xact_lock(4242)")
            _bridge_pre_squash(connection)
            config = alembic_config()
            config.attributes["connection"] = connection
            command.upgrade(config, "heads")
            connection.commit()
            if not postgres:
                # Planner statistics: without them SQLite may pick a tenant_id index (one value
                # for every row) over a selective one.
                connection.exec_driver_sql("PRAGMA analysis_limit=1000")
                connection.exec_driver_sql("ANALYZE")
                connection.commit()
        finally:
            # Migrations run with foreign keys off (see migrations/env.py), and SQLite ignores
            # turning them back on inside the transaction a migration leaves open: discard the
            # connection instead of returning it to the pool. The next one gets the pragmas
            # from make_engine's connect listener.
            connection.invalidate()
        # Still under the migration lock: only one of the processes converts the file.
        enable_incremental_vacuum(engine)


PRE_SQUASH_REVISIONS = {"0012", "0013", "0014"}
"""Revisions of the step-by-step history (squashed into the ``0015`` baseline) that
``_bridge_pre_squash`` still brings up to ``0015``. Older ones must be recreated."""


def _pre_squash_columns() -> list[tuple[str, Column]]:
    """The columns the former ``0013``, ``0014`` and ``0015`` added."""
    return [
        ("cv_settings", Column("trim_overlaps", Boolean(), server_default="1", nullable=False)),
        ("cv_settings", Column("photo", Boolean(), server_default="0", nullable=False)),
        ("generated_cvs", Column("photo", Boolean(), nullable=True)),
        ("application_events", Column("prep_sheet", JSON(), nullable=True)),
    ]


def _bridge_pre_squash(connection: Connection) -> None:
    """Bring a database stamped ``0012`` to ``0014`` (from before the revisions were squashed)
    to the ``0015`` baseline: add the columns the former ``0013`` to ``0015`` added, then stamp
    it ``0015`` so Alembic carries on from there. Alembic no longer knows those ids and would
    refuse to start."""
    inspector = inspect(connection)
    if not inspector.has_table("alembic_version"):
        return
    versions = {row[0] for row in connection.exec_driver_sql("SELECT version_num FROM alembic_version")}
    if not versions & PRE_SQUASH_REVISIONS:
        return
    log.info("Bringing a pre-squash database (revision %s) to the 0015 baseline", ", ".join(sorted(versions)))
    op = Operations(MigrationContext.configure(connection))
    for table, column in _pre_squash_columns():
        if column.name not in {c["name"] for c in inspector.get_columns(table)}:
            op.add_column(table, column)
    connection.exec_driver_sql("UPDATE alembic_version SET version_num = '0015'")


def _sqlite_file(engine: Engine) -> Path | None:
    database = engine.url.database if engine.dialect.name == "sqlite" else None
    return Path(database) if database and database != ":memory:" else None


def enable_incremental_vacuum(engine: Engine) -> None:
    """Switch the SQLite file to ``auto_vacuum=INCREMENTAL``, so ``reclaim_space`` can give
    the pages freed by the cleanup back to the disk. A database created without it needs one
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


def alembic_config(*, extra: bool = True) -> Config:
    """Alembic configuration of the migrations shipped in ``app/migrations`` (plus any added
    with ``add_version_location``)."""
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    if extra and _extra_version_locations:
        config.set_main_option("path_separator", "os")
        locations = [MIGRATIONS_DIR / "versions", *_extra_version_locations]
        config.set_main_option("version_locations", os.pathsep.join(str(p) for p in locations))
    return config


@contextmanager
def _migration_lock(engine: Engine) -> Iterator[None]:
    database = engine.url.database if engine.dialect.name == "sqlite" else None
    if not database or database == ":memory:":
        yield
        return
    with open(f"{database}.migrate.lock", "w") as lock_file:
        fcntl.flock(lock_file, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(lock_file, fcntl.LOCK_UN)


def session_factory(engine: Engine | None = None) -> sessionmaker[Session]:
    return sessionmaker(bind=engine or get_engine(), expire_on_commit=False)


def get_session() -> Iterator[Session]:
    """FastAPI dependency. Tests override this with a temporary SQLite database."""
    with session_factory()() as session:
        yield session
