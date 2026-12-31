"""Accounts and sign-in sessions.

There is a single account. The first visit creates it (``register``) for the ``default``
tenant, which holds all the data; after that nobody else can register. ``create_account`` is
the building block underneath, for a deployment that hands out tenants of its own.

Passwords are hashed with scrypt from the standard library, by default at the cost OWASP
recommends (``PASSWORD_SCRYPT_LOG2_N``; lower on a Raspberry Pi). A password hashed at another
cost is hashed again when its owner next signs in.

A session is a random token in an HttpOnly cookie; the database keeps only its SHA-256, so
there is no signing secret to generate, store or configure.

Locked out? From the API container:
``python -m app.services.auth reset-password <username>`` prints a new password and signs
every browser out.
"""

from __future__ import annotations

import hashlib
import hmac
import secrets
import sys
import threading
from datetime import timedelta

from sqlalchemy import delete, exists, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Tenant, User, UserSession, utcnow
from app.tenancy import DEFAULT_TENANT

SCRYPT_N, SCRYPT_R, SCRYPT_P = 2 ** get_settings().password_scrypt_log2_n, 8, 1
"""By default 128 MiB per hash: what OWASP's Password Storage Cheat Sheet recommends for scrypt."""

_HASHING = threading.BoundedSemaphore(2)
"""Held during each hash, so that a burst of sign-ins cannot use up the server's memory."""

_DUMMY_HASH: str | None = None


class RegistrationClosed(Exception):
    """Self-hosted, and the one account already exists."""


def _scrypt(password: str, salt: bytes, n: int, r: int, p: int) -> bytes:
    # OpenSSL refuses to use more than 32 MiB unless told otherwise; this allows twice the need.
    maxmem = 2 * 128 * r * (n + p + 2)
    with _HASHING:
        return hashlib.scrypt(password.encode(), salt=salt, n=n, r=r, p=p, dklen=32, maxmem=maxmem)


def _hash_prefix() -> str:
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}$"


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = _scrypt(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P)
    return f"{_hash_prefix()}{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, digest = stored.split("$")
        actual = _scrypt(password, bytes.fromhex(salt), int(n), int(r), int(p))
    except ValueError:
        return False
    return hmac.compare_digest(actual.hex(), digest)


def needs_rehash(stored: str) -> bool:
    """Whether ``stored`` was hashed at another cost than new passwords are."""
    return not stored.startswith(_hash_prefix())


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def has_users(session: Session) -> bool:
    return bool(session.scalar(select(exists().where(User.id.is_not(None)))))


def create_account(session: Session, username: str, password: str, tenant_id: str) -> User:
    """Add an account owning ``tenant_id`` (creating the tenant if it is new) and flush it, so
    its id is known; the caller commits. A taken username raises ``IntegrityError``."""
    if session.get(Tenant, tenant_id) is None:
        session.add(Tenant(id=tenant_id))
    user = User(username=username, password_hash=hash_password(password), tenant_id=tenant_id)
    session.add(user)
    session.flush()
    return user


def register(session: Session, username: str, password: str) -> User:
    """Create the install's one account, for the ``default`` tenant (committed)."""
    if has_users(session):
        raise RegistrationClosed
    try:
        user = create_account(session, username, password, DEFAULT_TENANT)
        session.commit()
    except IntegrityError as exc:  # a concurrent first sign-up
        session.rollback()
        raise RegistrationClosed from exc
    return user


def authenticate(session: Session, username: str, password: str) -> User | None:
    """The account, when the password is right. A hash of another cost is then replaced
    (committed)."""
    global _DUMMY_HASH
    user = session.scalar(select(User).where(User.username == username))
    if user is None:
        # Hash anyway, so the response time does not tell which usernames exist.
        _DUMMY_HASH = _DUMMY_HASH or hash_password("")
        verify_password(password, _DUMMY_HASH)
        return None
    stored = user.password_hash
    # Hashed before the password is known to be right: otherwise a wrong one would be refused
    # sooner for an account with an old, cheaper hash, which tells that the account exists.
    replacement = hash_password(password) if needs_rehash(stored) else None
    if not verify_password(password, stored):
        return None
    if replacement is not None:
        # Only over the hash that was checked: the password may have been changed meanwhile.
        session.execute(
            update(User).where(User.id == user.id, User.password_hash == stored).values(password_hash=replacement)
        )
        session.commit()
    return user


def start_session(session: Session, user: User, days: int) -> str:
    """A new session for ``user`` (committed); returns the token for the cookie. Expired
    sessions are cleared out on the way."""
    now = utcnow()
    session.execute(delete(UserSession).where(UserSession.expires_at < now))
    token = secrets.token_urlsafe(32)
    session.add(UserSession(token_hash=_token_hash(token), user_id=user.id, expires_at=now + timedelta(days=days)))
    session.commit()
    return token


def user_for_token(session: Session, token: str) -> User | None:
    """The account signed in with ``token``, unless the session is unknown or expired."""
    row = session.scalar(select(UserSession).where(UserSession.token_hash == _token_hash(token)))
    if row is None:
        return None
    expires_at = row.expires_at if row.expires_at.tzinfo else row.expires_at.replace(tzinfo=utcnow().tzinfo)
    return row.user if expires_at > utcnow() else None


def mark_onboarded(session: Session, user_id: int) -> User:
    """Record that the user finished the first-run setup wizard (committed). The first time
    counts: finishing again keeps the original timestamp."""
    user = session.get(User, user_id)
    if user is None:
        raise LookupError(f"no user with id {user_id}")
    if user.onboarded_at is None:
        user.onboarded_at = utcnow()
        session.commit()
    return user


def end_session(session: Session, token: str) -> None:
    session.execute(delete(UserSession).where(UserSession.token_hash == _token_hash(token)))
    session.commit()


def reset_password(session: Session, username: str) -> str:
    """Give ``username`` a new random password (returned) and sign out all its sessions.
    ``username`` is matched as sign-in matches it: stripped and lower-cased."""
    username = username.strip().lower()
    user = session.scalar(select(User).where(User.username == username))
    if user is None:
        raise LookupError(f"no user named {username!r}")
    password = secrets.token_urlsafe(12)
    user.password_hash = hash_password(password)
    session.execute(delete(UserSession).where(UserSession.user_id == user.id))
    session.commit()
    return password


USAGE = "usage: python -m app.services.auth reset-password <username>"


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[0] != "reset-password":
        print(USAGE, file=sys.stderr)
        return 2
    from app.db import init_db, session_factory

    init_db()
    username = argv[1]
    with session_factory()() as session:
        try:
            print(f"New password for {username}: {reset_password(session, username)}")
        except LookupError as exc:
            print(exc, file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
