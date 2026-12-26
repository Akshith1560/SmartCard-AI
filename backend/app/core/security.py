import base64
import hashlib
import time
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional
from uuid import UUID

import bcrypt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import APIKeyHeader, HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.base import get_db

bearer_scheme = HTTPBearer(auto_error=False)
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

ENCRYPTED_SECRET_PREFIX = "enc:v1:"


def _get_fernet() -> Fernet:
    """Derive a stable 32-byte Fernet key from SECRET_KEY for encrypting TOTP secrets at rest."""
    digest = hashlib.sha256(f"smartcard-ai:totp-at-rest:{settings.SECRET_KEY}".encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_secret(plaintext: str) -> str:
    """Encrypt a sensitive secret (such as a TOTP base32 key) for at-rest storage."""
    token = _get_fernet().encrypt(plaintext.encode("utf-8")).decode("ascii")
    return f"{ENCRYPTED_SECRET_PREFIX}{token}"


def decrypt_secret(stored: str) -> str:
    """Decrypt an at-rest secret; supports legacy unprefixed secrets for zero-downtime migration."""
    if not stored.startswith(ENCRYPTED_SECRET_PREFIX):
        return stored
    raw_token = stored[len(ENCRYPTED_SECRET_PREFIX) :]
    try:
        return _get_fernet().decrypt(raw_token.encode("ascii")).decode("utf-8")
    except InvalidToken as exc:
        raise ValueError("Unable to decrypt stored secret.") from exc


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against its bcrypt hash."""
    try:
        pw_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(pw_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    """Hash a password using bcrypt (cost 12)."""
    pw_bytes = password.encode("utf-8")[:72]
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(pw_bytes, salt).decode("utf-8")


def create_access_token(data: dict[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(data: dict[str, Any]) -> str:
    """Create a JWT refresh token with longer expiry."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT token. Raises JWTError on failure."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])


def session_version_matches(payload: dict[str, Any], user: Any) -> bool:
    """Legacy JWTs are valid until this particular account resets its password."""
    version = payload.get("session_version", 0)
    return type(version) is int and version == user.session_version


async def create_user_session(
    db: AsyncSession,
    user_id: UUID,
    auth_method: str,
    request: Optional[Request] = None,
    expires_minutes: Optional[int] = None,
) -> str:
    """Persist an active device session and return its session ID (`sid`) for JWT binding."""
    from app.models.auth_methods import UserSession

    now_ts = int(time.time())
    sid = str(uuid.uuid4())
    ip_address = request.client.host if (request and request.client) else None
    user_agent = (request.headers.get("user-agent") or "")[:255] if request else None
    ttl_seconds = (expires_minutes or settings.REFRESH_TOKEN_EXPIRE_DAYS * 1440) * 60
    db.add(
        UserSession(
            id=sid,
            user_id=user_id,
            auth_method=auth_method[:32],
            ip_address=ip_address,
            user_agent=user_agent or None,
            created_at=now_ts,
            last_seen_at=now_ts,
            expires_at=now_ts + ttl_seconds,
        )
    )
    await db.flush()
    return sid


def is_user_minor(date_of_birth: Optional[datetime | date]) -> bool:
    """Return True if user is strictly under 18 years old."""
    if date_of_birth is None:
        return False
    dob = date_of_birth.date() if isinstance(date_of_birth, datetime) else date_of_birth
    today = datetime.now(timezone.utc).date()
    age = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    return age < 18


async def _resolve_user_from_api_key(raw_key: str, db: AsyncSession):
    from app.models.auth_methods import UserApiKey
    from app.models.users import User

    cleaned = raw_key.strip()
    if not cleaned.startswith("sc_live_"):
        return None
    key_hash = hashlib.sha256(cleaned.encode("utf-8")).hexdigest()
    res = await db.execute(
        select(UserApiKey).where(
            UserApiKey.key_hash == key_hash,
            UserApiKey.revoked_at.is_(None),
        )
    )
    key_row = res.scalar_one_or_none()
    if not key_row:
        return None
    # Enforce 90-day default API key expiration
    if int(time.time()) - key_row.created_at > 90 * 86400:
        return None
    user_res = await db.execute(select(User).where(User.id == key_row.user_id))
    user = user_res.scalar_one_or_none()
    if user is None or not user.is_active:
        return None
    key_row.last_used_at = int(time.time())
    await db.flush()
    return user


async def _validate_active_session(
    sid: Optional[str], user_id: Optional[str], db: AsyncSession
) -> bool:
    """Validate persisted session ownership, revocation, and expiry for session-bound JWTs."""
    if not sid:
        # Legacy JWTs without a session ID remain governed by session_version.
        return True
    if not user_id:
        return False

    try:
        session_user_id = UUID(user_id)
    except (TypeError, ValueError):
        return False

    from app.models.auth_methods import UserSession

    res = await db.execute(
        select(UserSession).where(
            UserSession.id == sid,
            UserSession.user_id == session_user_id,
        )
    )
    session_row = res.scalar_one_or_none()
    if session_row is None or session_row.revoked_at is not None:
        return False
    return session_row.expires_at >= int(time.time())


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    x_api_key: Optional[str] = Depends(api_key_header),
    db: AsyncSession = Depends(get_db),
):
    """FastAPI dependency: validates Bearer JWT or X-API-Key header and returns the current user."""
    from app.models.users import User

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is not None:
        try:
            payload = decode_token(credentials.credentials)
            if payload.get("type") != "access":
                raise credentials_exception
            user_id: Optional[str] = payload.get("sub")
            if user_id is None:
                raise credentials_exception
            sid: Optional[str] = payload.get("sid")
        except JWTError:
            raise credentials_exception

        if not await _validate_active_session(sid, user_id, db):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session is no longer active. Please sign in again.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        result = await db.execute(select(User).where(User.id == UUID(user_id)))
        user = result.scalar_one_or_none()
        if user is None or not user.is_active or not session_version_matches(payload, user):
            raise credentials_exception
        return user

    if x_api_key:
        user = await _resolve_user_from_api_key(x_api_key, db)
        if user is not None:
            return user

    raise credentials_exception


async def get_current_admin_user(current_user=Depends(get_current_user)):
    """FastAPI dependency: requires admin privileges."""
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return current_user


async def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(
        HTTPBearer(auto_error=False)
    ),
    x_api_key: Optional[str] = Depends(api_key_header),
    db: AsyncSession = Depends(get_db),
):
    """FastAPI dependency: returns user if authenticated via Bearer JWT or X-API-Key, None otherwise."""
    if credentials is not None:
        try:
            from app.models.users import User

            payload = decode_token(credentials.credentials)
            if payload.get("type") != "access":
                return None
            user_id = payload.get("sub")
            if user_id is None:
                return None
            if not await _validate_active_session(payload.get("sid"), user_id, db):
                return None
            result = await db.execute(select(User).where(User.id == UUID(user_id)))
            user = result.scalar_one_or_none()
            return user if (user and user.is_active and session_version_matches(payload, user)) else None
        except Exception:
            return None

    if x_api_key:
        try:
            return await _resolve_user_from_api_key(x_api_key, db)
        except Exception:
            return None

    return None


async def require_strong_authenticated_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user=Depends(get_current_user),
):
    """Reject guest sessions and PIN-only sessions on sensitive security management endpoints."""
    if current_user.email.endswith("@guest.smartcard.ai"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Guest sessions cannot manage account security settings.",
        )
    if credentials is not None:
        try:
            payload = decode_token(credentials.credentials)
            if payload.get("is_guest") or payload.get("amr") == ["pin"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Full account authentication is required for this security action.",
                )
        except JWTError:
            pass
    return current_user


async def require_non_pin_authenticated_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user=Depends(get_current_user),
):
    """Allow registered full-auth users and active guest sessions, while blocking PIN-only sessions."""
    if credentials is not None:
        try:
            payload = decode_token(credentials.credentials)
            if payload.get("amr") == ["pin"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Full account authentication is required to change or remove your Quick PIN.",
                )
        except JWTError:
            pass
    return current_user
