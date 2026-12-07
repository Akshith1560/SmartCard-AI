import base64
import hashlib
import hmac
import secrets
import struct
import time
import uuid
from typing import Optional
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_current_user,
    verify_password,
)
from app.db.base import get_db
from app.models.auth_methods import AuthChallenge, UserTotp
from app.models.users import User
from app.schemas.schemas import TokenResponse
from app.services.auth_notifications import record_signin_event

router = APIRouter(prefix="/auth", tags=["Authentication Methods"])

CHALLENGE_TTL_SECONDS = 600
MAX_OTP_ATTEMPTS = 5


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _generate_totp_code(secret_b32: str, counter: int) -> str:
    key = base64.b32decode(secret_b32.upper(), casefold=True)
    msg = struct.pack(">Q", counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    code_int = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return f"{code_int % 1_000_000:06d}"


def verify_totp_code(secret_b32: str, code: str, window: int = 1) -> bool:
    cleaned = code.strip().replace(" ", "")
    if len(cleaned) != 6 or not cleaned.isdigit():
        return False
    now_step = int(time.time()) // 30
    for delta in range(-window, window + 1):
        if hmac.compare_digest(_generate_totp_code(secret_b32, now_step + delta), cleaned):
            return True
    return False


async def _send_auth_email(to_email: str, subject: str, html_body: str) -> bool:
    if not settings.RESEND_API_KEY:
        return False
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
            json={
                "from": settings.EMAIL_FROM,
                "to": [to_email],
                "subject": subject,
                "html": html_body,
            },
        )
        return 200 <= resp.status_code < 300


def _issue_tokens(user: User) -> TokenResponse:
    token_data = {"sub": str(user.id), "email": user.email}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


class EmailChallengeRequest(BaseModel):
    email: EmailStr


class OtpVerifyRequest(BaseModel):
    challenge_id: str
    code: str = Field(min_length=6, max_length=6)


class MagicLinkVerifyRequest(BaseModel):
    token: str = Field(min_length=16)


class TotpCodeRequest(BaseModel):
    code: str = Field(min_length=6, max_length=8)


class TotpLoginRequest(BaseModel):
    email: EmailStr
    password: str
    code: str = Field(min_length=6, max_length=8)


@router.get("/capabilities")
async def auth_capabilities():
    return {
        "passkeys_enabled": True,
        "totp_enabled": True,
        "email_auth_enabled": bool(settings.RESEND_API_KEY) or settings.ENVIRONMENT != "production",
    }


@router.post("/otp/request")
async def request_email_otp(
    payload: EmailChallengeRequest,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts))

    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()

    if not settings.RESEND_API_KEY and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email OTP delivery is not configured in production yet.",
        )

    challenge_id = str(uuid.uuid4())
    if not user or not user.is_active:
        return {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}

    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        AuthChallenge(
            id=challenge_id,
            user_id=user.id,
            method="email_otp",
            token_hash=_hash_token(code),
            expires_at=now_ts + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()

    sent = await _send_auth_email(
        user.email,
        "Your SmartCard AI sign-in code",
        f"<p>Your one-time sign-in code is <strong>{code}</strong>. It expires in 10 minutes.</p>",
    )
    resp: dict[str, object] = {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}
    if not sent and settings.ENVIRONMENT != "production":
        resp["dev_code"] = code
    return resp


@router.post("/otp/verify", response_model=TokenResponse)
async def verify_email_otp(
    payload: OtpVerifyRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    res = await db.execute(
        select(AuthChallenge).where(
            AuthChallenge.id == payload.challenge_id,
            AuthChallenge.method == "email_otp",
        )
    )
    row = res.scalar_one_or_none()
    if not row or row.consumed_at is not None or row.expires_at < now_ts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP is invalid or expired.")

    if row.attempts >= MAX_OTP_ATTEMPTS:
        row.consumed_at = now_ts
        await db.flush()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many invalid OTP attempts.")

    if not hmac.compare_digest(row.token_hash, _hash_token(payload.code.strip())):
        row.attempts += 1
        await db.flush()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid OTP code.")

    row.consumed_at = now_ts
    user_res = await db.execute(select(User).where(User.id == row.user_id))
    user = user_res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is unavailable.")

    await record_signin_event(db, user, "email_otp", request.client.host if request.client else None)
    await db.flush()
    return _issue_tokens(user)


@router.post("/magic-link/request")
async def request_magic_link(
    payload: EmailChallengeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts))

    if not settings.RESEND_API_KEY and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Magic link email delivery is not configured in production yet.",
        )

    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if not user or not user.is_active:
        return {"status": "sent", "expires_in": CHALLENGE_TTL_SECONDS}

    raw_token = secrets.token_urlsafe(32)
    db.add(
        AuthChallenge(
            id=str(uuid.uuid4()),
            user_id=user.id,
            method="magic_link",
            token_hash=_hash_token(raw_token),
            expires_at=now_ts + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()

    origin = (request.headers.get("origin") or "https://smartcard.ai").rstrip("/")
    magic_url = f"{origin}/auth?magic_token={quote(raw_token)}"
    sent = await _send_auth_email(
        user.email,
        "Your SmartCard AI sign-in link",
        f'<p>Click to sign in: <a href="{magic_url}">Sign in to SmartCard AI</a> (expires in 10 minutes).</p>',
    )
    resp: dict[str, object] = {"status": "sent", "expires_in": CHALLENGE_TTL_SECONDS}
    if not sent and settings.ENVIRONMENT != "production":
        resp["dev_token"] = raw_token
    return resp


@router.post("/magic-link/verify", response_model=TokenResponse)
async def verify_magic_link(
    payload: MagicLinkVerifyRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    token_hash = _hash_token(payload.token.strip())
    res = await db.execute(
        select(AuthChallenge).where(
            AuthChallenge.token_hash == token_hash,
            AuthChallenge.method == "magic_link",
        )
    )
    row = res.scalar_one_or_none()
    if not row or row.consumed_at is not None or row.expires_at < now_ts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Magic link is invalid or expired.")

    row.consumed_at = now_ts
    user_res = await db.execute(select(User).where(User.id == row.user_id))
    user = user_res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is unavailable.")

    await record_signin_event(db, user, "magic_link", request.client.host if request.client else None)
    await db.flush()
    return _issue_tokens(user)


@router.post("/totp/setup")
async def setup_totp(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    secret_b32 = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
    res = await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    existing = res.scalar_one_or_none()
    if existing:
        existing.secret_b32 = secret_b32
        existing.enabled = False
        existing.created_at = int(time.time())
    else:
        db.add(
            UserTotp(
                user_id=current_user.id,
                secret_b32=secret_b32,
                enabled=False,
                created_at=int(time.time()),
            )
        )
    await db.flush()
    label = quote(f"SmartCard AI:{current_user.email}")
    issuer = quote("SmartCard AI")
    otpauth_uri = f"otpauth://totp/{label}?secret={secret_b32}&issuer={issuer}"
    return {"secret": secret_b32, "otpauth_uri": otpauth_uri}


@router.post("/totp/enable")
async def enable_totp(
    payload: TotpCodeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    totp = res.scalar_one_or_none()
    if not totp or not verify_totp_code(totp.secret_b32, payload.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid authenticator code.")
    totp.enabled = True
    await db.flush()
    return {"enabled": True}


@router.post("/totp/disable")
async def disable_totp(
    payload: TotpCodeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    totp = res.scalar_one_or_none()
    if not totp or not totp.enabled or not verify_totp_code(totp.secret_b32, payload.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid authenticator code.")
    await db.delete(totp)
    await db.flush()
    return {"enabled": False}


@router.post("/totp/login", response_model=TokenResponse)
async def login_with_totp(
    payload: TotpLoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")

    totp_res = await db.execute(
        select(UserTotp).where(UserTotp.user_id == user.id, UserTotp.enabled == True)  # noqa: E712
    )
    totp = totp_res.scalar_one_or_none()
    if not totp or not verify_totp_code(totp.secret_b32, payload.code):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authenticator code.")

    await record_signin_event(db, user, "totp", request.client.host if request.client else None)
    await db.flush()
    return _issue_tokens(user)
