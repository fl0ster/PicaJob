"""Which job repository the feed is pulled from (``JobRepositorySettings``, one row per tenant).

The address entered on the Jobs page wins; without one, the server's ``JOB_REPOSITORY_URL``
(``Settings.scraper_url``) applies; with neither, nothing is configured and no jobs are
pulled (a fresh install starts so unless its environment names a repository). A saved
address takes the token saved with it, or the server's ``JOB_REPOSITORY_TOKEN`` while none
was saved (``token`` is ``NULL``).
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


def connection(session: Session, settings: Settings | None = None) -> Connection:
    """The repository the feed is pulled from now."""
    settings = settings or get_settings()
    row = _row(session)
    if row is not None and row.url:
        return Connection(url=row.url, token=settings.scraper_token if row.token is None else row.token, source="saved")
    if settings.scraper_url.strip():
        return Connection(url=settings.scraper_url.strip().rstrip("/"), token=settings.scraper_token, source="env")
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
    choice (the server's default applies again). ``token=None`` keeps the saved token
    (or the server's, while none was saved); ``""`` = no token. ``ValueError`` for a bad URL."""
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
    row.url = normalized
    if token is not None:
        row.token = token.strip()
    session.commit()
