"""A template for your own job source. Pica ships no job boards: bring your own.

Copy this file to ``<key>.py`` in this folder (a name starting with ``_`` is never loaded, so
this one is skipped), fill in the board's address and the parsing, and it appears on the
scraper's settings page. Respect the board's terms of use and robots.txt, and keep the request
rate low. The full contract is in
``packages/jobsources/pica_jobsources/sources/__init__.py``.
"""

from __future__ import annotations

import re

import httpx

from pica_jobsources.fetch import FETCH_TIMEOUT, HEADERS
from pica_jobsources.sources._helpers import html_to_text, jsonld_jobposting

NAME = "Example board"
URL = "https://jobs.example.com/offers"
"""The listing page that is scraped."""
DOMAINS = ("jobs.example.com",)
"""Hostnames this module parses (also for "Import from URL")."""

_OFFER_LINK = re.compile(r'href="(/offers/[^"#?]+)"')


def fetch_jobs() -> list[dict]:
    """Every offer currently listed, as ``{"link": absolute URL}``."""
    response = httpx.get(URL, headers=HEADERS, timeout=FETCH_TIMEOUT, follow_redirects=True)
    response.raise_for_status()
    links = dict.fromkeys(f"https://jobs.example.com{path}" for path in _OFFER_LINK.findall(response.text))
    return [{"link": link} for link in links]


# The parse hooks get the job page's HTML. Many boards embed a schema.org JobPosting; read it
# once with the cached helper. Return "" for a field the page lacks: the generic parser fills it.


def parse_title(html: str) -> str:
    return str((jsonld_jobposting(html) or {}).get("title") or "")


def parse_company(html: str) -> str:
    company = (jsonld_jobposting(html) or {}).get("hiringOrganization") or {}
    return str(company.get("name") or "") if isinstance(company, dict) else ""


def parse_description(html: str) -> str:
    return html_to_text((jsonld_jobposting(html) or {}).get("description"))
