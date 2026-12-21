"""``normalize_link``: a job link as stored in ``Job.link`` and compared for duplicates.

Two links that differ only in what does not pick another page are the same job: the case of
the scheme and host, a default port, the fragment, the order of the query parameters and
tracking parameters (``utm_*``, click ids). Every other query parameter is kept (some boards
name the offer by one, ``?id=123``), and so are the scheme, ``www.`` and a trailing slash:
the result is what the user opens, and some sites serve only one form.

Jobs stored before links were normalized keep their link as it was.
"""

from __future__ import annotations

from urllib.parse import unquote, urlsplit, urlunsplit

TRACKING_PARAMS = frozenset(
    {
        "fbclid",
        "gclid",
        "gbraid",
        "wbraid",
        "dclid",
        "msclkid",
        "yclid",
        "igshid",
        "mc_cid",
        "mc_eid",
        "_ga",
        "_gl",
        "trk",
        "trackingid",
        "refid",
    }
)

DEFAULT_PORTS = {"http": 80, "https": 443}


def _tracking(name: str) -> bool:
    name = name.lower()
    return name.startswith("utm_") or name in TRACKING_PARAMS


def normalize_link(link: str) -> str:
    """``link`` normalized (see the module docstring); a link that is no http(s) URL
    (``manual:…``) is returned stripped."""
    link = link.strip()
    parts = urlsplit(link)
    scheme = parts.scheme.lower()
    if scheme not in DEFAULT_PORTS or not parts.hostname:
        return link
    try:
        port = parts.port
    except ValueError:  # a port that is no number
        return link
    netloc = parts.hostname if port in (None, DEFAULT_PORTS[scheme]) else f"{parts.hostname}:{port}"
    # Filtered and sorted as written, not decoded and re-encoded: the kept ones stay as they were.
    query = "&".join(sorted(p for p in parts.query.split("&") if p and not _tracking(unquote(p.split("=", 1)[0]))))
    return urlunsplit((scheme, netloc, parts.path, query, ""))
