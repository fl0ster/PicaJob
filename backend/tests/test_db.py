"""``init_db`` migrates databases to the latest Alembic revision."""

from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory

import app.models  # noqa: F401 - register the models on Base.metadata
from app.db import Base, alembic_config, init_db, make_engine, session_factory


def assert_at_head(engine) -> None:
    head = ScriptDirectory.from_config(alembic_config()).get_current_head()
    with engine.connect() as conn:
        assert MigrationContext.configure(conn).get_current_revision() == head


def assert_matches_models(engine) -> None:
    """The database is at the head revision and its schema is what ``app.models`` describes."""
    assert_at_head(engine)
    with engine.connect() as conn:
        context = MigrationContext.configure(conn, opts={"compare_type": True})
        assert compare_metadata(context, Base.metadata) == []


def test_migrations_match_the_models(tmp_path):
    """Fails when a model changed without a migration: add one with
    ``alembic revision --autogenerate -m "..."`` (see backend/README.md)."""
    engine = make_engine(f"sqlite:///{tmp_path / 'fresh.db'}")
    init_db(engine)
    assert_matches_models(engine)


def test_the_baseline_keeps_the_last_revision_id():
    """Databases migrated before the revisions were squashed are stamped ``0015``: the baseline
    must keep that id, or they would fail to start."""
    script = ScriptDirectory.from_config(alembic_config())
    assert [r.revision for r in script.walk_revisions()][-1] == "0015"


def test_init_db_leaves_foreign_keys_enforced_on_pooled_connections(tmp_path):
    """Migrations run with foreign keys off; that connection must not go back to the pool."""
    engine = make_engine(f"sqlite:///{tmp_path / 'fk.db'}")
    init_db(engine)  # applies the revisions
    with engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
    init_db(engine)  # nothing to apply
    with engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def test_test_database_matches_the_models(engine):
    """The database the suite runs on (Postgres with ``TEST_DATABASE_URL``) is migrated right."""
    assert_matches_models(engine)


def test_0016_drops_the_account_extras_and_keeps_the_account(tmp_path):
    """Upgrading a populated ``0015`` database keeps its account; downgrading brings the dropped
    tables and columns back."""
    from alembic import command
    from sqlalchemy import inspect

    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0015")
    with engine.begin() as conn:
        conn.exec_driver_sql("INSERT INTO tenants (id, created_at) VALUES ('default', '2026-01-01')")
        conn.exec_driver_sql(
            "INSERT INTO users (username, password_hash, tenant_id, created_at, is_admin, llm_tokens_granted)"
            " VALUES ('me', 'x', 'default', '2026-01-01', 0, 0)"
        )
        conn.exec_driver_sql("INSERT INTO invite_codes (code, token_allowance, created_at) VALUES ('C', 1, '2026-01-01')")

    init_db(engine)
    assert_matches_models(engine)
    tables = inspect(engine).get_table_names()
    assert "invite_codes" not in tables and "early_access_requests" not in tables
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT username, tenant_id FROM users").all() == [("me", "default")]

    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.downgrade(config, "0015")
    columns = {c["name"] for c in inspect(engine).get_columns("users")}
    assert {"is_admin", "llm_tokens_granted"} <= columns
    assert {"invite_codes", "early_access_requests"} <= set(inspect(engine).get_table_names())


def test_0019_reads_work_modes_from_locations(tmp_path):
    from alembic import command

    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0018")
    rows = [("job", "Hybrid, Warsaw"), ("job", "Remote"), ("job", "Kraków"), ("job", None), ("education", "Remote")]
    with engine.begin() as conn:
        conn.exec_driver_sql("INSERT INTO tenants (id, created_at) VALUES ('default', '2026-01-01')")
        for kind, location in rows:
            conn.exec_driver_sql(
                "INSERT INTO work_history"
                " (tenant_id, kind, date_start, employer, role, location, tech, created_at, updated_at)"
                " VALUES ('default', ?, '2020-01-01', 'A', 'B', ?, '[]', '2026-01-01', '2026-01-01')",
                (kind, location),
            )

    init_db(engine)
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT work_mode, location FROM work_history ORDER BY id").all() == [
            ("hybrid", "Warsaw"),
            ("remote", None),
            (None, "Kraków"),
            (None, None),
            (None, "Remote"),
        ]

    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.downgrade(config, "0018")
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT kind, location FROM work_history ORDER BY id").all() == rows


def test_0020_reads_countries_from_locations(tmp_path):
    from alembic import command

    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0019")
    locations = ["Warsaw, Poland", "Poland", "Atlanta, Georgia", "Kraków", None]
    with engine.begin() as conn:
        conn.exec_driver_sql("INSERT INTO tenants (id, created_at) VALUES ('default', '2026-01-01')")
        for location in locations:
            conn.exec_driver_sql(
                "INSERT INTO work_history"
                " (tenant_id, kind, date_start, employer, role, location, tech, created_at, updated_at)"
                " VALUES ('default', 'job', '2020-01-01', 'A', 'B', ?, '[]', '2026-01-01', '2026-01-01')",
                (location,),
            )

    init_db(engine)
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT location, country FROM work_history ORDER BY id").all() == [
            ("Warsaw", "Poland"),
            (None, "Poland"),
            ("Atlanta, Georgia", None),
            ("Kraków", None),
            (None, None),
        ]

    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.downgrade(config, "0019")
    with engine.connect() as conn:
        assert [row[0] for row in conn.exec_driver_sql("SELECT location FROM work_history ORDER BY id")] == locations


def test_another_version_location_is_migrated_too(tmp_path, monkeypatch):
    """A deployment's own branch (``add_version_location``) runs after ours, and the account
    export still reads our revision."""
    from sqlalchemy import inspect

    from app import db
    from app.services.account_export import alembic_revision

    versions = tmp_path / "extra"
    versions.mkdir()
    (versions / "x0001_extra.py").write_text(
        "import sqlalchemy as sa\nfrom alembic import op\n"
        "revision = 'x0001'\ndown_revision = None\nbranch_labels = ('extra',)\ndepends_on = '0016'\n"
        "def upgrade():\n    op.create_table('extra_things', sa.Column('id', sa.Integer(), primary_key=True))\n"
        "def downgrade():\n    op.drop_table('extra_things')\n"
    )
    monkeypatch.setattr(db, "_extra_version_locations", [])
    db.add_version_location(versions)
    engine = make_engine(f"sqlite:///{tmp_path / 'x.db'}")
    init_db(engine)
    assert "extra_things" in inspect(engine).get_table_names()
    with session_factory(engine)() as session:
        assert alembic_revision(session) == ScriptDirectory.from_config(alembic_config(extra=False)).get_current_head()


def test_0024_keeps_the_repository_an_install_already_synced_from(tmp_path):
    from alembic import command

    engine = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0023")
    with engine.begin() as conn:
        conn.exec_driver_sql("INSERT INTO tenants (id, created_at) VALUES ('default', '2026-01-01')")
        conn.exec_driver_sql("INSERT INTO tenants (id, created_at) VALUES ('fresh', '2026-01-01')")
        conn.exec_driver_sql(
            "INSERT INTO feed_state (tenant_id, stream, cursor, value) VALUES"
            " ('default', 'origin', 0, ' https://repo.example.com/ '), ('default', 'postings:a|data', 4, NULL),"
            " ('fresh', 'origin', 0, '/')"
        )

    init_db(engine)
    with engine.connect() as conn:
        # Normalized as the app compares addresses, so the server's token still matches it.
        assert conn.exec_driver_sql("SELECT tenant_id, url, token FROM job_repository_settings").all() == [
            ("default", "https://repo.example.com", None)
        ]
        # The origin too, or the first sync would take the same address for a feed move.
        assert conn.exec_driver_sql("SELECT tenant_id, value FROM feed_state WHERE stream = 'origin'").all() == [
            ("default", "https://repo.example.com"),
            ("fresh", ""),
        ]

    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.downgrade(config, "0023")
    with engine.connect() as conn:
        assert conn.exec_driver_sql("SELECT count(*) FROM feed_state").scalar() == 3


def test_a_pre_squash_0012_database_is_bridged(tmp_path):
    """A database stamped ``0012`` (before the revisions were squashed) gets the columns of the
    former ``0013`` to ``0015`` and then the later revisions, instead of failing to start."""
    from alembic import command

    engine = make_engine(f"sqlite:///{tmp_path / 'pre_squash.db'}")
    config = alembic_config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0015")
    with engine.begin() as conn:
        conn.exec_driver_sql("ALTER TABLE cv_settings DROP COLUMN trim_overlaps")
        conn.exec_driver_sql("ALTER TABLE cv_settings DROP COLUMN photo")
        conn.exec_driver_sql("ALTER TABLE generated_cvs DROP COLUMN photo")
        conn.exec_driver_sql("ALTER TABLE application_events DROP COLUMN prep_sheet")
        conn.exec_driver_sql("UPDATE alembic_version SET version_num = '0012'")

    init_db(engine)
    assert_matches_models(engine)


def test_timestamps_come_back_in_utc_stored_as_before(db_session):
    """``UtcDateTime``: SQLite keeps no offset, so values come back tagged UTC (the API sends
    them with ``+00:00``, not as a bare time the browser reads as local). The stored text is
    what plain ``DateTime`` wrote, so existing databases need no migration."""
    from datetime import UTC, datetime, timedelta, timezone

    from sqlalchemy import text

    from app.services.gmail_monitor import get_monitor_settings

    warsaw = timezone(timedelta(hours=1))
    row = get_monitor_settings(db_session)
    row.next_run_at = datetime(2026, 1, 1, 11, 0, tzinfo=warsaw)  # converted to UTC
    row.last_run_at = datetime(2026, 1, 1, 10, 0)  # naive: taken to be UTC
    db_session.commit()

    stored = db_session.execute(text("SELECT next_run_at, last_run_at FROM gmail_monitor_settings")).one()
    assert tuple(stored) == ("2026-01-01 10:00:00.000000", "2026-01-01 10:00:00.000000")
    db_session.expire_all()
    row = get_monitor_settings(db_session)
    assert row.next_run_at == row.last_run_at == datetime(2026, 1, 1, 10, 0, tzinfo=UTC)
    assert row.next_run_at.tzinfo is UTC


def test_autogenerate_writes_utc_timestamps_as_plain_datetime(tmp_path):
    """New migrations must not import the app's ``UtcDateTime``: they get the stored type."""
    from alembic.autogenerate import produce_migrations, render_python_code

    from app.db import render_item

    engine = make_engine(f"sqlite:///{tmp_path / 'empty.db'}")
    with engine.connect() as conn:
        ops = produce_migrations(MigrationContext.configure(conn), Base.metadata)
    code = render_python_code(ops.upgrade_ops, render_item=render_item)
    assert "sa.Column('next_run_at', sa.DateTime(timezone=True)" in code
    assert "UtcDateTime" not in code
