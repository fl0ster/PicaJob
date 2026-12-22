"""``init_db`` on a database from before role categories and ``posting_html``: the columns
are added, the stored parsed postings get "other" (their pages are not re-parsed) and the
pages move to ``posting_html``, nothing else changes."""

from datetime import UTC, datetime

from sqlalchemy import create_engine, inspect, select, text

from pica_job_repository import db
from pica_job_repository.feed import prune
from pica_job_repository.store import Posting, PostingHtml, Source, StoredPage

OLD_POSTINGS = """
CREATE TABLE postings (
    id INTEGER PRIMARY KEY AUTOINCREMENT, source_key VARCHAR(64), link VARCHAR(2048) UNIQUE,
    html TEXT, title TEXT, company_raw TEXT, company_key VARCHAR(256), description TEXT,
    salary JSON, work_mode VARCHAR(16), parse_error TEXT, first_seen_at DATETIME,
    last_seen_at DATETIME, enrichment JSON, enriched_at DATETIME
)
"""


def test_init_db_adds_role_categories_and_marks_old_postings_other(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "MOVE_HTML_BATCH", 2)  # several batches
    engine = create_engine(f"sqlite:///{tmp_path / 'old.db'}")
    now = datetime.now(UTC).isoformat()
    with engine.begin() as conn:
        conn.execute(text(OLD_POSTINGS))
        for n, (title, error) in enumerate([("QA Engineer", None), ("Ślusarz", None), (None, "boom")]):
            conn.execute(
                text(
                    "INSERT INTO postings (source_key, link, html, title, parse_error, first_seen_at, last_seen_at)"
                    " VALUES ('dropin', :link, :html, :title, :error, :now, :now)"
                ),
                {"link": f"https://x/{n}", "html": f"<html>{n}</html>", "title": title, "error": error, "now": now},
            )

    db.init_db(engine)
    db.init_db(engine)  # idempotent

    columns = {c["name"] for c in inspect(engine).get_columns("postings")}
    assert {"role_category", "role_category_raw"} <= columns
    indexes = {i["name"] for i in inspect(engine).get_indexes("postings")}
    assert {"ix_postings_role_category", "ix_postings_source_company"} <= indexes
    with engine.connect() as conn:
        rows = conn.execute(text("SELECT title, role_category FROM postings ORDER BY id")).all()
    assert rows == [("QA Engineer", "other"), ("Ślusarz", "other"), (None, None)]  # unparsed postings are not served

    assert "html" not in columns
    with engine.connect() as conn:
        pages = conn.execute(text("SELECT posting_id, html FROM posting_html ORDER BY posting_id")).all()
    assert pages == [(1, "<html>0</html>"), (2, "<html>1</html>"), (3, "<html>2</html>")]


def test_a_pruned_posting_takes_its_page_along(session):
    old = datetime(2020, 1, 1, tzinfo=UTC)
    session.add(Source(key="x", name="X"))
    session.commit()
    dates = {"first_seen_at": old, "last_seen_at": old}
    session.add_all(
        [
            Posting(source_key="x", link="https://x/1", page=StoredPage.of("p"), **dates),
            Posting(source_key="x", link="https://x/2", legacy_page=PostingHtml(html="p"), **dates),
        ]
    )
    session.commit()
    assert prune(session, retention_days=30) == 2
    assert session.scalar(text("SELECT count(*) FROM posting_pages")) == 0
    assert session.scalar(text("SELECT count(*) FROM posting_html")) == 0


def test_legacy_pages_are_compressed_in_batches(session):
    session.add(Source(key="x", name="X"))
    session.commit()
    session.add_all(
        Posting(source_key="x", link=f"https://x/{n}", legacy_page=PostingHtml(html=f"<html>{n}" + " job" * 5000))
        for n in range(5)
    )
    session.commit()
    raw = session.scalar(text("SELECT sum(length(html)) FROM posting_html"))
    assert db.compress_legacy_pages(session, batch=2) == 5
    assert db.compress_legacy_pages(session) == 0
    assert session.scalar(text("SELECT count(*) FROM posting_html")) == 0
    assert session.scalar(text("SELECT sum(length(html_z)) FROM posting_pages")) * 10 < raw
    session.expire_all()
    posting = session.scalar(select(Posting).where(Posting.link == "https://x/3"))
    assert posting.html.startswith("<html>3 job") and posting.legacy_page is None


def _fill_and_delete(engine, rows: int = 400) -> None:
    with engine.begin() as conn:
        conn.execute(text("CREATE TABLE IF NOT EXISTS filler (data BLOB)"))
        for _ in range(rows):
            conn.execute(text("INSERT INTO filler VALUES (randomblob(16000))"))
    with engine.begin() as conn:
        conn.execute(text("DELETE FROM filler"))


def _pragma(engine, name: str) -> int:
    with engine.connect() as conn:
        return conn.execute(text(f"PRAGMA {name}")).scalar()


def test_init_db_switches_an_existing_database_to_incremental_vacuum(tmp_path):
    engine = db.make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    _fill_and_delete(engine, rows=10)
    assert _pragma(engine, "auto_vacuum") == 0

    db.init_db(engine)
    db.init_db(engine)  # nothing to convert the second time

    assert _pragma(engine, "auto_vacuum") == 2


def test_reclaim_space_gives_free_pages_back(tmp_path):
    path = tmp_path / "repository.db"
    engine = db.make_engine(f"sqlite:///{path}")
    db.init_db(engine)
    _fill_and_delete(engine)
    assert db.reclaim_space(engine, min_free_pages=10**9) == 0  # below the threshold: left alone
    with engine.connect() as conn:
        conn.execute(text("PRAGMA wal_checkpoint(TRUNCATE)"))
    size = path.stat().st_size

    assert db.reclaim_space(engine) > 1000

    assert _pragma(engine, "freelist_count") == 0
    assert path.stat().st_size < size // 2
    assert not path.with_name("repository.db-wal").stat().st_size
