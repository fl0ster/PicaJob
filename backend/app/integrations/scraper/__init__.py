"""Client of the job repository (``job-repository/``): the job feed the app ingests."""

from app.integrations.scraper.client import (
    ScraperClient,
    ScraperError,
    ScraperFactory,
    ScraperNotConfigured,
    ScraperUnavailable,
    get_scraper,
    get_scraper_factory,
)

__all__ = [
    "ScraperClient",
    "ScraperError",
    "ScraperFactory",
    "ScraperNotConfigured",
    "ScraperUnavailable",
    "get_scraper",
    "get_scraper_factory",
]
