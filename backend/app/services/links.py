"""``link_key``: a job link as compared for duplicates (``Job.link_key``).

Two links that differ only in what does not pick another page are the same job: the scheme
(http/https), case of the host, a leading ``www.``, a default port, a trailing slash, the
fragment, the order of the query parameters and tracking parameters (``utm_*``, click ids).
Every other query parameter is kept: some boards name the offer by one (``?id=123``).
"""

from __future__ import annotations

from urllib.parse import parse_qsl, urlencode, urlsplit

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


def _tracking(name: str) -> bool:
    name = name.lower()
    return name.startswith("utm_") or name in TRACKING_PARAMS


def link_key(link: str) -> str:
    """``link`` normalized for comparing; a link that is no URL (``manual:…``) is returned
    stripped."""
    link = link.strip()
    parts = urlsplit(link)
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        return link
    try:
        port = parts.port
    except ValueError:  # a port that is no number
        return link
    host = parts.hostname.removeprefix("www.")
    port = port if port not in (None, 80, 443) else None
    netloc = f"{host}:{port}" if port else host
    path = parts.path.rstrip("/")
    query = urlencode(sorted((k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if not _tracking(k)))
    return f"{netloc}{path}" + (f"?{query}" if query else "")
