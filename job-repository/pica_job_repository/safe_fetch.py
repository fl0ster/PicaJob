"""Fetching a page from a user-supplied URL without opening an SSRF hole.

The scraper only fetches links on known job-board domains, but the "import job" endpoint
fetches whatever link the user typed and returns the parsed text. ``fetch_public_html``
therefore:

- only allows ``http``/``https`` URLs whose host resolves exclusively to public (global
  unicast) addresses, rejecting loopback, private, link-local (cloud metadata), CGNAT,
  multicast and reserved ranges, including IPv4-mapped IPv6 forms of them;
- connects to the address it checked (the URL host is swapped for the IP, with ``Host``
  and TLS SNI/certificate checks still using the hostname), so a DNS answer that changes
  between the check and the connect (DNS rebinding) cannot redirect the request;
- follows redirects itself, running every hop through the same checks;
- streams the body and stops at ``MAX_BYTES``, decompressing it itself so that no more than
  that is ever unpacked: a few hundred bytes of nested gzip can unpack to gigabytes;
- cuts the connections after ``TOTAL_TIMEOUT``: the timeouts of httpx start again with every
  byte received, so a page sent slowly enough would never end.
"""

from __future__ import annotations

import ipaddress
import socket
import threading
import time
import zlib
from collections.abc import Iterator
from contextlib import contextmanager, suppress
from typing import Any

import httpx
from pica_jobsources.fetch import FETCH_TIMEOUT, HEADERS

MAX_BYTES = 3 * 1024 * 1024
MAX_REDIRECTS = 5
TOTAL_TIMEOUT = 30.0
"""Seconds for the whole fetch, redirects included."""

_PUBLIC_IPV6 = ipaddress.IPv6Network("2000::/3")
"""Global unicast. Outside it, ``is_global`` also accepts forms that wrap an IPv4 address, private
ones included (NAT64's ``64:ff9b::/96``, the old ``::a.b.c.d``)."""


class UnsafeURLError(ValueError):
    """The URL is not an http(s) URL pointing at a public address."""


class FetchError(RuntimeError):
    """The page could not be fetched (unresolvable host, too many redirects, too large)."""


IPAddress = ipaddress.IPv4Address | ipaddress.IPv6Address


def _is_public(ip: IPAddress) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if isinstance(ip, ipaddress.IPv6Address) and ip not in _PUBLIC_IPV6:
        return False
    return ip.is_global and not ip.is_multicast


def resolve_public(host: str, port: int) -> IPAddress:
    """A public address of ``host``; raises ``UnsafeURLError`` if any address it resolves
    to is not public (a mixed answer could be steered to the private one)."""
    try:
        literal = ipaddress.ip_address(host)
    except ValueError:
        literal = None
    if literal is not None:
        addresses = [literal]
    else:
        try:
            infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
        except (socket.gaierror, UnicodeError) as exc:
            raise FetchError(f"could not resolve {host}") from exc
        addresses = [ipaddress.ip_address(str(info[4][0]).split("%", 1)[0]) for info in infos]
    if not addresses:
        raise FetchError(f"could not resolve {host}")
    for ip in addresses:
        if not _is_public(ip):
            raise UnsafeURLError("the link points to a local or private network address")
    return addresses[0]


def _check_url(url: httpx.URL) -> None:
    if url.scheme not in ("http", "https") or not url.host:
        raise UnsafeURLError("link must be an http(s) URL")


class _Deadline:
    """Shuts down every connection opened under it once ``seconds`` have passed, which wakes up
    whatever is blocked on it (TLS handshake, headers or body). ``trace`` is httpcore's hook."""

    def __init__(self, seconds: float) -> None:
        self._ends = time.monotonic() + seconds
        self._lock = threading.Lock()
        self._sockets: list[socket.socket] = []
        self._timer = threading.Timer(seconds, self._shut_down)
        self._timer.daemon = True

    @property
    def expired(self) -> bool:
        return time.monotonic() >= self._ends

    def trace(self, event: str, info: dict[str, Any]) -> None:
        if event != "connection.connect_tcp.complete":
            return
        # A duplicate: the TLS layer takes the original over, and closing it frees its number.
        duplicate = info["return_value"].get_extra_info("socket").dup()
        with self._lock:
            self._sockets.append(duplicate)
        if self.expired:
            self._shut_down()

    def _shut_down(self) -> None:
        with self._lock:
            for sock in self._sockets:
                with suppress(OSError):  # closed by the other side already
                    sock.shutdown(socket.SHUT_RDWR)

    def __enter__(self) -> _Deadline:
        self._timer.start()
        return self

    def __exit__(self, *_: object) -> None:
        self._timer.cancel()
        with self._lock:
            for sock in self._sockets:
                sock.close()
            self._sockets.clear()


@contextmanager
def _open_public(url: str, transport: httpx.BaseTransport | None) -> Iterator[tuple[httpx.URL, httpx.Response]]:
    """The final URL and successful, unread response for ``url``, after redirects."""
    try:
        current = httpx.URL(url)
    except httpx.InvalidURL as exc:
        raise UnsafeURLError("link must be an http(s) URL") from exc
    with (
        _Deadline(TOTAL_TIMEOUT) as deadline,
        _too_slow(deadline),
        httpx.Client(transport=transport, follow_redirects=False, timeout=FETCH_TIMEOUT, trust_env=False) as client,
    ):
        for _ in range(MAX_REDIRECTS + 1):
            _check_url(current)
            ip = resolve_public(current.host, current.port or (443 if current.scheme == "https" else 80))
            headers = {**HEADERS, "Host": current.netloc.decode("ascii"), "Accept-Encoding": "gzip"}
            extensions: dict[str, Any] = {"trace": deadline.trace}
            if current.scheme == "https":
                extensions["sni_hostname"] = current.host
            pinned = current.copy_with(host=str(ip))
            with client.stream("GET", pinned, headers=headers, extensions=extensions) as resp:
                if resp.is_redirect and "location" in resp.headers:
                    current = current.join(resp.headers["location"])
                    continue
                resp.raise_for_status()
                yield current, resp
                return
        raise FetchError("too many redirects")


@contextmanager
def _too_slow(deadline: _Deadline) -> Iterator[None]:
    """A ``FetchError`` for whatever happened because ``deadline`` cut the connection: an error, or
    a body that seems to end there."""
    try:
        yield
    except UnsafeURLError:
        raise
    except Exception as exc:
        if deadline.expired:
            raise FetchError("the page took too long to load") from exc
        raise
    if deadline.expired:
        raise FetchError("the page took too long to load")


def _read_body(resp: httpx.Response) -> bytes:
    """The body, unpacked, of at most ``MAX_BYTES``. Not ``iter_bytes``, which unpacks each chunk
    whole, through as many layers as the page declares, before its size can be checked."""
    encoding = resp.headers.get("content-encoding", "").strip().lower()
    if encoding not in ("", "identity", "gzip", "x-gzip"):  # only gzip was asked for
        raise FetchError("the page is compressed in an unsupported way")
    unpack = zlib.decompressobj(16 + zlib.MAX_WBITS) if "gzip" in encoding else None
    body = bytearray()
    received = 0
    for chunk in resp.iter_raw():
        received += len(chunk)
        try:
            body += unpack.decompress(chunk, MAX_BYTES + 1 - len(body)) if unpack else chunk
        except zlib.error as exc:
            raise FetchError("the page is not valid gzip") from exc
        if max(received, len(body)) > MAX_BYTES:
            raise FetchError("the page is too large to import")
    return bytes(body)


def fetch_public_html(url: str, *, transport: httpx.BaseTransport | None = None) -> str:
    """Text of the page at ``url`` (see the module docstring for the guarantees)."""
    with _open_public(url, transport) as (_, resp):
        declared = resp.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > MAX_BYTES:
            raise FetchError("the page is too large to import")
        return _read_body(resp).decode(resp.encoding or "utf-8", errors="replace")


def fetch_public_headers(url: str, *, transport: httpx.BaseTransport | None = None) -> tuple[httpx.URL, httpx.Headers]:
    """Final URL and response headers of the page at ``url``, without reading its body."""
    with _open_public(url, transport) as (final, resp):
        return final, resp.headers
