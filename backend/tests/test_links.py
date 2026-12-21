"""``app.services.links.normalize_link``: job links as stored and compared for duplicates."""

import pytest

from app.services.links import normalize_link


@pytest.mark.parametrize(
    "link",
    [
        "https://jobs.example/offer/1",
        "HTTPS://JOBS.example/offer/1",
        "https://jobs.example:443/offer/1#apply",
        "https://jobs.example/offer/1?utm_source=li&utm_medium=x&fbclid=abc&gclid=d",
        "  https://jobs.example/offer/1?trk=feed  ",
    ],
)
def test_variants_of_one_link_normalize_alike(link):
    assert normalize_link(link) == "https://jobs.example/offer/1"


def test_kept_query_parameters_are_sorted_but_not_reencoded():
    assert (
        normalize_link("https://jobs.example/o?b=x%20y&flag&a=1&utm_campaign=z") == "https://jobs.example/o?a=1&b=x%20y&flag"
    )
    assert normalize_link("https://jobs.example/o?id=1") != normalize_link("https://jobs.example/o?id=2")


def test_what_may_pick_another_page_is_kept():
    for link in [
        "http://jobs.example/o",
        "https://www.jobs.example/o/",
        "https://jobs.example/Offer",
        "https://jobs.example:8080/o",
    ]:
        assert normalize_link(link) == link


@pytest.mark.parametrize("link", ["manual:abc123", "not a url", "https://jobs.example:bad/o"])
def test_non_urls_are_kept(link):
    assert normalize_link(link) == link
