"""Which job repository the feed is pulled from (``JobRepositorySettings``, one row per tenant).

The address entered on the Jobs page wins; without one, the server's ``JOB_REPOSITORY_URL``
(``Settings.scraper_url``) applies; with neither, nothing is configured and no jobs are
pulled (a fresh install starts so unless its environment names a repository).

A token only ever goes to the address it belongs to (``token_for``): the token saved with an
address to that address, the server's ``JOB_REPOSITORY_TOKEN`` to the server's
``JOB_REPOSITORY_URL``, and nothing to any other address. So typing another address never
sends a token meant for a different host, and no account can make the server reveal its own
token by testing an address it controls.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal
from urllib.parse import urlsplit

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.integrations.scraper import ScraperClient
from app.models import JobRepositorySettings

Source = Literal["saved", "env"]


@dataclass(frozen=True)
class Connection:
    url: str | None
    """Base URL of the repository's API; ``None`` = none configured."""
    token: str
    source: Source | None
    """Where ``url`` comes from: the Jobs page (``saved``) or the server's environment."""

    @property
    def configured(self) -> bool:
        return self.url is not None


def _row(session: Session) -> JobRepositorySettings | None:
    return session.scalar(select(JobRepositorySettings))


def _clean(url: str | None) -> str | None:
    """``url`` without blanks or trailing slashes (how addresses are compared); ``None`` if empty."""
    return (url or "").strip().rstrip("/") or None


def _env_url(settings: Settings) -> str | None:
    """The server's ``JOB_REPOSITORY_URL``, normalized; ``None`` when unset."""
    return _clean(settings.scraper_url)


def token_for(session: Session, settings: Settings, url: str) -> str:
    """The token to send to ``url`` (normalized) when none is given: the one saved with that
    very address; else the server's ``JOB_REPOSITORY_TOKEN`` if ``url`` is the server's
    ``JOB_REPOSITORY_URL``; else none."""
    url = _clean(url)
    row = _row(session)
    if row is not None and _clean(row.url) == url and row.token is not None:
        return row.token
    if url is not None and url == _env_url(settings):
        return settings.scraper_token
    return ""


def connection(session: Session, settings: Settings | None = None) -> Connection:
    """The repository the feed is pulled from now."""
    settings = settings or get_settings()
    row = _row(session)
    if row is not None and (saved := _clean(row.url)):
        return Connection(url=saved, token=token_for(session, settings, saved), source="saved")
    if env_url := _env_url(settings):
        return Connection(url=env_url, token=settings.scraper_token, source="env")
    return Connection(url=None, token="", source=None)


def client_for(conn: Connection, settings: Settings | None = None) -> ScraperClient:
    return ScraperClient(settings, url=conn.url or "", token=conn.token)


def scraper_for(session: Session, settings: Settings | None = None) -> ScraperClient:
    """A client of the current repository (it raises ``ScraperNotConfigured`` without one)."""
    settings = settings or get_settings()
    return client_for(connection(session, settings), settings)


def normalize_url(url: str) -> str:
    """``url`` stripped of blanks and trailing slashes; ``ValueError`` unless it is an
    ``http(s)://host...`` address."""
    url = url.strip().rstrip("/")
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        raise ValueError("Enter the repository's address, e.g. http://job-repository:8100")
    if parts.query or parts.fragment:
        raise ValueError("The address cannot have a query or a fragment")
    return url


def save_connection(session: Session, url: str | None, token: str | None) -> None:
    """Save the repository chosen on the Jobs page and commit. A blank ``url`` drops the
    choice (the server's default applies again). ``token=None`` keeps the saved token only
    while the address stays the same; another address starts without one (``token_for``
    then gives it the server's token only if it is the server's address). ``""`` = no token.
    ``ValueError`` for a bad URL."""
    row = _row(session)
    if not url or not url.strip():
        if row is not None:
            session.delete(row)
            session.commit()
        return
    normalized = normalize_url(url)
    if row is None:
        row = JobRepositorySettings()
        session.add(row)
    if token is not None:
        row.token = token.strip()
    elif _clean(row.url) != normalized:
        row.token = None  # the old address's token never goes to the new one
    row.url = normalized
    session.commit()
