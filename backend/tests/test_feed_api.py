"""``/api/feed``: feed status for the Jobs page and syncing on demand."""

from datetime import UTC, datetime, timedelta

from rq.job import JobStatus
from sqlalchemy import select

from app import models
from app.config import get_settings
from app.main import app
from app.scheduler.feed import FEED_SYNC_JOB_ID

BASE = "/api/feed"


def test_healthy_feed_is_ok(client, scraper):
    body = client.get(BASE).json()
    assert body["ok"] is True and body["reachable"] is True and body["managed"] is False
    assert body["error"] is None and body["truncated"] == []


def test_unreachable_scraper_is_an_issue(client, scraper):
    scraper.down = True
    body = client.get(BASE).json()
    assert body["ok"] is False and body["reachable"] is False and "unreachable" in body["error"]


def test_failed_last_sync_and_recent_truncation_are_issues(client, scraper, db_session):
    now = datetime.now(UTC)
    db_session.add_all(
        [
            models.FeedState(stream=models.FeedState.ORIGIN, value="x", last_sync_at=now, last_error="HTTP 401"),
            models.FeedState(stream=models.FeedState.postings("skillshot", "data"), cursor=3, truncated_at=now),
            models.FeedState(
                stream=models.FeedState.postings("skillshot", "engineering"), cursor=3, truncated_at=now - timedelta(hours=1)
            ),
            models.FeedState(
                stream=models.FeedState.postings("old", "data"), cursor=3, truncated_at=now - timedelta(days=30)
            ),
        ]
    )
    db_session.commit()
    body = client.get(BASE).json()
    assert body["ok"] is False and body["last_sync_error"] == "HTTP 401"
    # Old notices expire; a source missed in several categories is reported once, at the latest.
    assert [t["source"] for t in body["truncated"]] == ["skillshot"]


def test_sync_enqueues_once(client, fake_queue):
    first = client.post(f"{BASE}/sync")
    assert first.status_code == 202
    job = first.json()
    assert job["job_id"] == FEED_SYNC_JOB_ID and job["status"] == "queued"
    (queued,) = fake_queue.jobs
    assert queued.func_name == "app.tasks.ingest.ingest_postings"

    # A sync already queued (e.g. the scheduled one) is followed, not duplicated.
    assert client.post(f"{BASE}/sync").json()["job_id"] == FEED_SYNC_JOB_ID
    assert len(fake_queue.jobs) == 1

    queued.set_status(JobStatus.FINISHED)
    assert client.post(f"{BASE}/sync").json()["status"] == "queued"  # finished one replaced


def _without_env_repository():
    settings = app.dependency_overrides[get_settings]().model_copy(update={"scraper_url": "", "scraper_token": ""})
    app.dependency_overrides[get_settings] = lambda: settings
    return settings


def test_a_fresh_install_has_no_repository(client, scraper):
    _without_env_repository()
    body = client.get(BASE).json()
    assert body["configured"] is False and body["scraper_url"] is None and body["url_source"] is None
    assert body["ok"] is False and body["reachable"] is False and body["error"] is None
    assert scraper.calls == []  # nothing to ask


def test_the_servers_repository_applies_until_one_is_saved(client, fake_queue, db_session):
    body = client.get(BASE).json()
    assert (body["configured"], body["scraper_url"], body["url_source"]) == (True, "http://scraper:8100", "env")

    res = client.put(f"{BASE}/repository", json={"url": " https://jobs.example/ ", "token": "secret"})
    assert res.status_code == 200, res.text
    body = res.json()
    assert (body["scraper_url"], body["url_source"], body["has_token"]) == ("https://jobs.example", "saved", True)
    assert "secret" not in res.text
    # Another repository: its feed is pulled right away.
    assert [job.func_name for job in fake_queue.jobs] == ["app.tasks.ingest.ingest_postings"]

    # A blank address goes back to the server's.
    body = client.put(f"{BASE}/repository", json={"url": ""}).json()
    assert (body["scraper_url"], body["url_source"]) == ("http://scraper:8100", "env")
    assert db_session.scalar(select(models.JobRepositorySettings)) is None


def test_saving_keeps_or_clears_the_token(client, scraper, db_session):
    _without_env_repository()
    client.put(f"{BASE}/repository", json={"url": "http://repo:8100", "token": "t1"})
    assert client.put(f"{BASE}/repository", json={"url": "http://repo:8100"}).json()["has_token"] is True
    assert scraper.opened[-1] == ("http://repo:8100", "t1")  # the status asked the saved repository
    body = client.put(f"{BASE}/repository", json={"url": "http://repo:8100", "token": ""}).json()
    assert body["has_token"] is False and body["configured"] is True
    assert db_session.scalar(select(models.JobRepositorySettings.token)) == ""


def test_saving_the_same_repository_starts_no_sync(client, fake_queue):
    client.put(f"{BASE}/repository", json={"url": "http://scraper:8100"})
    assert fake_queue.jobs == []  # the server's address already: nothing changed


def test_bad_addresses_are_rejected(client):
    for url in ("job-repository:8100", "ftp://repo", "http://", "http://repo?x=1"):
        res = client.put(f"{BASE}/repository", json={"url": url})
        assert res.status_code == 422, url
        assert client.post(f"{BASE}/repository/test", json={"url": url}).status_code == 422, url


def test_checking_a_repository_saves_nothing(client, scraper, db_session):
    scraper.add_source("skillshot")
    body = client.post(f"{BASE}/repository/test", json={"url": "http://other:8100/", "token": "x"}).json()
    assert body == {
        "ok": True,
        "url": "http://other:8100",
        "error": None,
        "version": "test",
        "categories": len(scraper.categories()),
        "sources": 1,
    }
    assert scraper.opened == [("http://other:8100", "x")]
    assert db_session.scalar(select(models.JobRepositorySettings)) is None

    scraper.down = True
    body = client.post(f"{BASE}/repository/test", json={"url": "http://other:8100"}).json()
    assert body["ok"] is False and "unreachable" in body["error"] and body["version"] is None


def test_checking_without_a_token_uses_the_saved_one(client, scraper):
    client.put(f"{BASE}/repository", json={"url": "http://repo:8100", "token": "kept"})
    client.post(f"{BASE}/repository/test", json={"url": "http://repo:8100"})
    assert scraper.opened[-1] == ("http://repo:8100", "kept")


def _with_env_token(url="http://scraper:8100", token="server-secret"):
    settings = app.dependency_overrides[get_settings]().model_copy(update={"scraper_url": url, "scraper_token": token})
    app.dependency_overrides[get_settings] = lambda: settings


def test_no_token_goes_to_another_address(client, scraper):
    """Neither the saved token nor the server's is ever sent to an address it is not for."""
    _with_env_token()
    client.put(f"{BASE}/repository", json={"url": "http://repo:8100", "token": "saved-secret"})

    client.post(f"{BASE}/repository/test", json={"url": "http://attacker.example"})
    assert scraper.opened[-1] == ("http://attacker.example", "")

    # Each token goes to its own address only.
    client.post(f"{BASE}/repository/test", json={"url": "http://repo:8100/"})
    assert scraper.opened[-1] == ("http://repo:8100", "saved-secret")
    client.post(f"{BASE}/repository/test", json={"url": "http://scraper:8100"})
    assert scraper.opened[-1] == ("http://scraper:8100", "server-secret")


def test_saving_another_address_drops_the_old_token(client, scraper, db_session):
    _with_env_token()
    client.put(f"{BASE}/repository", json={"url": "http://repo:8100", "token": "saved-secret"})

    body = client.put(f"{BASE}/repository", json={"url": "http://other:8100"}).json()

    assert body["has_token"] is False
    assert scraper.opened[-1] == ("http://other:8100", "")
    assert db_session.scalar(select(models.JobRepositorySettings.token)) is None


def test_the_servers_token_goes_only_to_the_servers_address(client, scraper):
    _with_env_token()
    # Saved without a token: the server's address keeps the server's token ...
    assert client.put(f"{BASE}/repository", json={"url": "http://scraper:8100/"}).json()["has_token"] is True
    assert scraper.opened[-1] == ("http://scraper:8100", "server-secret")
    # ... another address gets none.
    assert client.put(f"{BASE}/repository", json={"url": "http://elsewhere:8100"}).json()["has_token"] is False
    assert scraper.opened[-1] == ("http://elsewhere:8100", "")
