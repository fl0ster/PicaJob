"""``app.services.links.link_key``: job links as compared for duplicates."""

import pytest

from app.services.links import link_key


@pytest.mark.parametrize(
    "link",
    [
        "https://jobs.example/offer/1",
        "http://jobs.example/offer/1",
        "https://www.JOBS.example/offer/1/",
        "https://jobs.example:443/offer/1#apply",
        "https://jobs.example/offer/1?utm_source=li&utm_medium=x&fbclid=abc&gclid=d",
        "  https://jobs.example/offer/1?trk=feed  ",
    ],
)
def test_variants_of_one_link_share_a_key(link):
    assert link_key(link) == "jobs.example/offer/1"


def test_meaningful_query_parameters_are_kept_in_order():
    assert link_key("https://jobs.example/o?b=2&a=1&utm_campaign=z") == "jobs.example/o?a=1&b=2"
    assert link_key("https://jobs.example/o?id=1") != link_key("https://jobs.example/o?id=2")


def test_path_case_and_other_ports_matter():
    assert link_key("https://jobs.example/Offer") != link_key("https://jobs.example/offer")
    assert link_key("https://jobs.example:8080/o") == "jobs.example:8080/o"


@pytest.mark.parametrize("link", ["manual:abc123", "not a url", "https://jobs.example:bad/o"])
def test_non_urls_are_kept(link):
    assert link_key(link) == link
