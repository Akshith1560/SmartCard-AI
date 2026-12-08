"""Email-verified password recovery; never return or log a raw recovery token."""
import asyncio
import hashlib
import logging
import secrets
import time
import uuid
from html import escape
from urllib.parse import quote, urlsplit

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth_methods import _send_auth_email
from app.core.config import settings
from app.core.security import get_password_hash
from app.db.base import get_db
from app.models.audit import AuditLog
from app.models.auth_methods import AuthChallenge
from app.models.users import User

router = APIRouter(prefix="/auth/password-reset", tags=["Password Recovery"])
logger = logging.getLogger(__name__)
RESET_METHOD = "password_reset"
RESET_TTL = 900
REQUEST_WINDOW = 3600
MAX_REQUESTS = 3
GENERIC_MESSAGE = "If an eligible account exists, a reset link will be sent to its email address."
INVALID_MESSAGE = "This reset link is invalid, expired, or already used. Request a new link."


class ResetRequest(BaseModel):
    email: EmailStr


class ResetConfirm(BaseModel):
    token: str = Field(min_length=32, max_length=128)
    password: str = Field(min_length=12, max_length=72)


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _recovery_origin() -> str:
    # Never derive reset links from Host or an arbitrary Origin header.
    origin = settings.FRONTEND_URL.rstrip("/")
    try:
        parsed = urlsplit(origin)
        allowed = {value.rstrip("/") for value in settings.ALLOWED_ORIGINS}
        valid = (
            parsed.hostname and not parsed.username and not parsed.password
            and not parsed.path and not parsed.query and not parsed.fragment
            and (parsed.scheme == "https" or (
                settings.ENVIRONMENT != "production" and parsed.scheme == "http"
                and parsed.hostname in {"localhost", "127.0.0.1"}
            ))
            and origin in allowed
        )
    except ValueError:
        valid = False
    if not valid:
        raise HTTPException(503, "Password recovery is not configured. Please contact support.")
    return origin


async def _deliver(email: str, subject: str, body: str) -> None:
    # Run after response; never expose provider errors, addresses, or token-bearing URLs.
    try:
        if not await _send_auth_email(email, subject, body):
            logger.warning("Password recovery email delivery unsuccessful.")
    except Exception:
        logger.warning("Password recovery email delivery unsuccessful.")


@router.post("/request", status_code=202)
async def request_reset(payload: ResetRequest, background: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    if not settings.RESEND_API_KEY or not settings.EMAIL_FROM.strip():
        raise HTTPException(503, "Password recovery email is not configured. Please contact support.")
    origin = _recovery_origin()
    now = int(time.time())
    # Serialize requests for an account on PostgreSQL; count used and unused requests alike.
    user = (await db.execute(select(User).where(User.email == str(payload.email).lower()).with_for_update())).scalar_one_or_none()
    generic = {"message": GENERIC_MESSAGE}
    if not user or not user.is_active or user.email.endswith("@guest.smartcard.ai"):
        return generic
    cutoff = now - REQUEST_WINDOW + RESET_TTL
    # Preserve the full throttle window; unrelated OTP/magic-link cleanup excludes reset challenges.
    await db.execute(delete(AuthChallenge).where(
        AuthChallenge.user_id == user.id, AuthChallenge.method == RESET_METHOD,
        AuthChallenge.expires_at <= cutoff,
    ))
    count, newest = (await db.execute(
        select(func.count(AuthChallenge.id), func.max(AuthChallenge.expires_at)).where(
            AuthChallenge.user_id == user.id,
            AuthChallenge.method == RESET_METHOD,
            AuthChallenge.expires_at > cutoff,
        )
    )).one()
    if count >= MAX_REQUESTS or (newest is not None and newest > now + RESET_TTL - 60):
        return generic
    token = secrets.token_urlsafe(32)
    db.add(AuthChallenge(
        id=str(uuid.uuid4()), user_id=user.id, method=RESET_METHOD,
        token_hash=_digest(token), expires_at=now + RESET_TTL,
    ))
    email = user.email
    await db.commit()
    # URL fragment is not transmitted in HTTP requests or server access logs.
    link = escape(f"{origin}/auth/recover#reset_token={quote(token, safe='')}", quote=True)
    background.add_task(_deliver, email, "Reset your SmartCard AI password",
        f'<p>To reset your password, <a href="{link}">open the secure reset page</a>. '
        'The link expires in 15 minutes. If you did not request this, ignore this email.</p>')
    return generic


@router.post("/confirm")
async def confirm_reset(payload: ResetConfirm, background: BackgroundTasks, db: AsyncSession = Depends(get_db)):
    # bcrypt truncates beyond 72 bytes; reject instead of silently truncating a new password.
    if len(payload.password.encode("utf-8")) > 72:
        raise HTTPException(422, "Use a password between 12 characters and 72 UTF-8 bytes.")
    now = int(time.time())
    token_hash = _digest(payload.token)
    candidate = (await db.execute(select(AuthChallenge.user_id).where(
        AuthChallenge.method == RESET_METHOD,
        AuthChallenge.token_hash == token_hash,
        AuthChallenge.consumed_at.is_(None),
        AuthChallenge.expires_at > now,
    ))).scalar_one_or_none()
    if candidate is None:
        raise HTTPException(400, INVALID_MESSAGE)
    # Lock in the same order as request_reset, then atomically claim the token.
    user = (await db.execute(select(User).where(User.id == candidate).with_for_update())).scalar_one_or_none()
    if not user or not user.is_active or user.email.endswith("@guest.smartcard.ai"):
        raise HTTPException(400, INVALID_MESSAGE)
    now = int(time.time())
    claimed = await db.execute(update(AuthChallenge).where(
        AuthChallenge.user_id == user.id, AuthChallenge.method == RESET_METHOD,
        AuthChallenge.token_hash == token_hash, AuthChallenge.consumed_at.is_(None),
        AuthChallenge.expires_at > now,
    ).values(consumed_at=now).execution_options(synchronize_session=False))
    if claimed.rowcount != 1:
        raise HTTPException(400, INVALID_MESSAGE)
    user.hashed_password = await asyncio.to_thread(get_password_hash, payload.password)
    user.session_version += 1
    # Invalidate outstanding email sign-in/reset links; preserve registered factors and API keys.
    await db.execute(update(AuthChallenge).where(
        AuthChallenge.user_id == user.id,
        AuthChallenge.method.in_([RESET_METHOD, "email_otp", "magic_link"]),
        AuthChallenge.consumed_at.is_(None),
    ).values(consumed_at=now).execution_options(synchronize_session=False))
    db.add(AuditLog(user_id=user.id, action="user.password_reset", resource_type="user", resource_id=str(user.id)))
    email = user.email
    await db.commit()
    background.add_task(_deliver, email, "Your SmartCard AI password changed",
        "<p>Your password was changed and previous login sessions were invalidated. "
        "If this was not you, contact support immediately.</p>")
    return {"message": "Password reset successfully. Sign in with your new password."}
