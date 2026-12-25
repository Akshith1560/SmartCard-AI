import base64
import hashlib
import hmac
import re
import secrets
import struct
import time
import uuid
from datetime import timedelta
from typing import Optional
from urllib.parse import quote, urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
import jwt
from jwt.exceptions import PyJWTError as JWTError
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.endpoints.auth import enforce_totp_if_enabled
from app.core.config import settings
from app.core.security import (
    bearer_scheme,
    create_access_token,
    create_refresh_token,
    create_user_session,
    decode_token,
    decrypt_secret,
    encrypt_secret,
    get_current_user,
    get_password_hash,
    require_non_pin_authenticated_user,
    require_strong_authenticated_user,
    verify_password,
)
from app.db.base import get_db
from app.models.audit import AuditLog
from app.models.auth_methods import (
    AuthChallenge,
    UserApiKey,
    UserPhoneVerification,
    UserQuickPin,
    UserRecoveryCode,
    UserSession,
    UserTotp,
)
from app.models.passkeys import Passkey
from app.models.users import User, UserPreferences
from app.schemas.schemas import TokenResponse
from app.services.auth_notifications import record_signin_event

router = APIRouter(prefix="/auth", tags=["Authentication Methods"])

CHALLENGE_TTL_SECONDS = 600
OTP_RESEND_COOLDOWN_SECONDS = 30
MAX_OTP_ATTEMPTS = 5
MAX_PIN_ATTEMPTS = 5
PIN_LOCKOUT_SECONDS = 900
RECOVERY_CODE_COUNT = 10
E164_PHONE_RE = re.compile(r"^\+[1-9]\d{7,14}$")


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _normalize_recovery_code(raw: str) -> str:
    return raw.strip().upper().replace(" ", "").replace("-", "")


def _normalize_phone(raw: str) -> str:
    cleaned = re.sub(r"[\s\-()]", "", raw.strip())
    if not cleaned.startswith("+") and cleaned.isdigit() and len(cleaned) == 10:
        cleaned = f"+91{cleaned}"
    if not E164_PHONE_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Enter a valid mobile number in international format (e.g. +919876543210).",
        )
    return cleaned


def _generate_totp_code(secret_b32: str, counter: int) -> str:
    padded = secret_b32.upper()
    pad_len = (-len(padded)) % 8
    key = base64.b32decode(padded + ("=" * pad_len), casefold=True)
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


async def _send_auth_sms(to_phone: str, body: str) -> bool:
    if not settings.is_sms_configured():
        return False
    url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.TWILIO_ACCOUNT_SID}/Messages.json"
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            url,
            auth=(settings.TWILIO_ACCOUNT_SID or "", settings.TWILIO_AUTH_TOKEN or ""),
            data={
                "To": to_phone,
                "From": settings.TWILIO_FROM_NUMBER or "",
                "Body": body,
            },
        )
        return 200 <= resp.status_code < 300


async def _enforce_resend_cooldown(db: AsyncSession, user_id: uuid.UUID, method: str, now_ts: int) -> None:
    """Prevent OTP flooding by enforcing a resend cooldown per user and method."""
    if settings.ENVIRONMENT == "test":
        return
    min_expires = now_ts + CHALLENGE_TTL_SECONDS - OTP_RESEND_COOLDOWN_SECONDS
    recent_res = await db.execute(
        select(AuthChallenge).where(
            AuthChallenge.user_id == user_id,
            AuthChallenge.method == method,
            AuthChallenge.consumed_at.is_(None),
            AuthChallenge.expires_at > min_expires,
        )
    )
    if recent_res.scalars().first() is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting another code.",
        )


def _extract_current_sid(credentials: Optional[HTTPAuthorizationCredentials]) -> Optional[str]:
    if credentials is None:
        return None
    try:
        return decode_token(credentials.credentials).get("sid")
    except JWTError:
        return None


async def _issue_session_tokens(
    db: AsyncSession,
    user: User,
    auth_method: str,
    request: Optional[Request] = None,
    expires_minutes: Optional[int] = None,
    extra_claims: Optional[dict] = None,
) -> TokenResponse:
    sid = await create_user_session(
        db,
        user.id,
        auth_method,
        request=request,
        expires_minutes=expires_minutes,
    )
    token_data: dict[str, object] = {"sub": str(user.id), "email": user.email, "sid": sid, "session_version": user.session_version}
    if extra_claims:
        token_data.update(extra_claims)
    ttl = expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES
    return TokenResponse(
        access_token=create_access_token(token_data, expires_delta=timedelta(minutes=ttl)),
        refresh_token=create_refresh_token(token_data),
        expires_in=ttl * 60,
    )


def _resolve_allowed_origin(request: Request) -> str:
    allowed = {o.rstrip("/") for o in settings.ALLOWED_ORIGINS}
    allowed.add(settings.FRONTEND_URL.rstrip("/"))
    raw_origin = request.headers.get("origin")
    if not raw_origin:
        return settings.FRONTEND_URL.rstrip("/")
    normalized = raw_origin.rstrip("/")
    if normalized not in allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Untrusted OAuth redirect origin.")
    return normalized


def _make_pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")
    return verifier, challenge


def _sign_oauth_state(provider: str, redirect_uri: str, code_verifier: Optional[str] = None) -> str:
    payload: dict[str, object] = {
        "type": "oauth_state",
        "provider": provider,
        "redirect_uri": redirect_uri,
        "nonce": secrets.token_urlsafe(16),
        "exp": int(time.time()) + CHALLENGE_TTL_SECONDS,
    }
    if code_verifier:
        payload["cv"] = code_verifier
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def _verify_oauth_state(state: str, provider: str) -> tuple[str, Optional[str]]:
    try:
        payload = jwt.decode(state, settings.SECRET_KEY, algorithms=[settings.ALGORITHM], options={"require": ["exp"]})
    except JWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OAuth state is invalid or expired.",
        ) from exc
    if payload.get("type") != "oauth_state" or payload.get("provider") != provider:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OAuth state mismatch.",
        )
    return str(payload.get("redirect_uri") or ""), payload.get("cv")


# --- Request Schemas ---


class EmailChallengeRequest(BaseModel):
    email: EmailStr


class OtpVerifyRequest(BaseModel):
    challenge_id: str
    code: str = Field(min_length=6, max_length=6)
    totp_code: Optional[str] = Field(default=None, min_length=6, max_length=8)


class MagicLinkVerifyRequest(BaseModel):
    token: str = Field(min_length=16)
    totp_code: Optional[str] = Field(default=None, min_length=6, max_length=8)


class TotpCodeRequest(BaseModel):
    code: str = Field(min_length=6, max_length=8)


class TotpLoginRequest(BaseModel):
    email: EmailStr
    password: str
    code: str = Field(min_length=6, max_length=8)


class RecoveryCodeLoginRequest(BaseModel):
    email: EmailStr
    password: str
    recovery_code: str = Field(min_length=6, max_length=24)


class QuickPinSetupRequest(BaseModel):
    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class QuickPinLoginRequest(BaseModel):
    email: EmailStr
    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    totp_code: Optional[str] = Field(default=None, min_length=6, max_length=8)


class QuickPinActivateRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    full_name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    totp_code: Optional[str] = Field(default=None, min_length=6, max_length=8)
    consent_data_processing: bool = True


class GuestUpgradeRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=255)
    quick_pin: Optional[str] = Field(default=None, min_length=6, max_length=6, pattern=r"^\d{6}$")
    consent_data_processing: bool = True


class PhoneLinkRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)


class PhoneLinkVerifyRequest(BaseModel):
    challenge_id: str
    code: str = Field(min_length=6, max_length=6)


class SmsOtpRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)


class SmsOtpVerifyRequest(BaseModel):
    challenge_id: str
    code: str = Field(min_length=6, max_length=6)
    totp_code: Optional[str] = Field(default=None, min_length=6, max_length=8)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class PasswordResetConfirmRequest(BaseModel):
    challenge_id: str
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)


class ApiKeyCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)


class OAuthCallbackRequest(BaseModel):
    code: str = Field(min_length=4)
    state: str = Field(min_length=16)


# --- Capabilities & Unified Security Overview ---


@router.get("/capabilities")
async def auth_capabilities():
    email_provider_ready = settings.is_email_auth_configured()
    sms_provider_ready = settings.is_sms_configured()
    is_prod = settings.ENVIRONMENT == "production"
    return {
        "passkeys_enabled": True,
        "totp_enabled": True,
        "email_auth_enabled": email_provider_ready or not is_prod,
        "email_provider_configured": email_provider_ready,
        "sms_otp_enabled": sms_provider_ready or not is_prod,
        "sms_provider_configured": sms_provider_ready,
        "password_reset_enabled": email_provider_ready or not is_prod,
        "google_oauth_enabled": bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET),
        "github_oauth_enabled": bool(settings.GITHUB_CLIENT_ID and settings.GITHUB_CLIENT_SECRET),
        "recovery_codes_enabled": True,
        "quick_pin_enabled": True,
        "api_keys_enabled": True,
        "guest_mode_enabled": True,
    }


@router.get("/security/overview")
async def security_overview(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    is_guest = current_user.email.endswith("@guest.smartcard.ai")
    is_pin_session = False
    current_sid = None
    if credentials is not None:
        try:
            decoded = decode_token(credentials.credentials)
            current_sid = decoded.get("sid")
            if decoded.get("amr") == ["pin"]:
                is_pin_session = True
            if decoded.get("is_guest"):
                is_guest = True
        except JWTError:
            pass

    pin_row = (
        await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == current_user.id))
    ).scalar_one_or_none()
    totp_row = (
        await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    ).scalar_one_or_none()
    rc_rows = (
        await db.execute(
            select(UserRecoveryCode).where(
                UserRecoveryCode.user_id == current_user.id,
                UserRecoveryCode.used_at.is_(None),
            )
        )
    ).scalars().all()
    passkey_rows = (
        await db.execute(select(Passkey).where(Passkey.user_id == current_user.id))
    ).scalars().all()
    phone_row = (
        await db.execute(select(UserPhoneVerification).where(UserPhoneVerification.user_id == current_user.id))
    ).scalar_one_or_none()
    session_rows = (
        await db.execute(
            select(UserSession).where(
                UserSession.user_id == current_user.id,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at >= now_ts,
            )
        )
    ).scalars().all()
    api_key_rows = (
        await db.execute(
            select(UserApiKey).where(
                UserApiKey.user_id == current_user.id,
                UserApiKey.revoked_at.is_(None),
            )
        )
    ).scalars().all()

    pin_locked = bool(pin_row and pin_row.locked_until and pin_row.locked_until > now_ts)
    pin_lockout_remaining = (
        max(0, pin_row.locked_until - now_ts) if (pin_row and pin_locked and pin_row.locked_until) else 0
    )

    is_prod = settings.ENVIRONMENT == "production"
    return {
        "email": current_user.email,
        "is_guest": is_guest,
        "requires_strong_auth": is_guest or is_pin_session,
        "is_pin_session": is_pin_session,
        "password": {
            "configured": not is_guest,
        },
        "quick_pin": {
            "enabled": bool(pin_row),
            "updated_at": pin_row.updated_at if pin_row else None,
            "failed_attempts": pin_row.failed_attempts if pin_row else 0,
            "max_attempts": MAX_PIN_ATTEMPTS,
            "is_locked": pin_locked,
            "lockout_remaining_seconds": pin_lockout_remaining,
        },
        "totp": {
            "enabled": bool(totp_row and totp_row.enabled),
            "pending_setup": bool(totp_row and not totp_row.enabled),
            "enforced_on_login": True,
            "encrypted_at_rest": True,
        },
        "passkeys": {
            "count": len(passkey_rows),
        },
        "phone_sms": {
            "phone": phone_row.phone if phone_row else current_user.phone,
            "verified": bool(phone_row and phone_row.verified),
            "provider_configured": settings.is_sms_configured(),
            "sms_login_available": settings.is_sms_configured() or not is_prod,
            "provider_name": "Twilio" if settings.is_sms_configured() else None,
        },
        "email_auth": {
            "provider_configured": settings.is_email_auth_configured(),
            "available": settings.is_email_auth_configured() or not is_prod,
            "provider_name": "Resend" if settings.is_email_auth_configured() else None,
        },
        "oauth": {
            "google_configured": bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET),
            "github_configured": bool(settings.GITHUB_CLIENT_ID and settings.GITHUB_CLIENT_SECRET),
        },
        "recovery_codes": {
            "remaining": len(rc_rows),
        },
        "sessions": {
            "active_count": len(session_rows),
            "current_session_id": current_sid,
        },
        "api_keys": {
            "active_count": len(api_key_rows),
        },
    }


# --- Email OTP & Magic Link ---


@router.post("/otp/request")
async def request_email_otp(
    payload: EmailChallengeRequest,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts, AuthChallenge.method != "password_reset"))

    if not settings.RESEND_API_KEY and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email OTP delivery is not configured in production yet.",
        )

    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()

    challenge_id = str(uuid.uuid4())
    if not user or not user.is_active:
        return {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}

    await _enforce_resend_cooldown(db, user.id, "email_otp", now_ts)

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

    user_res = await db.execute(select(User).where(User.id == row.user_id))
    user = user_res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is unavailable.")

    await enforce_totp_if_enabled(db, user, payload.totp_code)

    row.consumed_at = now_ts
    await record_signin_event(db, user, "email_otp", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, "email_otp", request=request)
    await db.flush()
    return tokens


@router.post("/magic-link/request")
async def request_magic_link(
    payload: EmailChallengeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts, AuthChallenge.method != "password_reset"))

    if not settings.RESEND_API_KEY and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Magic link email delivery is not configured in production yet.",
        )

    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if not user or not user.is_active:
        return {"status": "sent", "expires_in": CHALLENGE_TTL_SECONDS}

    await _enforce_resend_cooldown(db, user.id, "magic_link", now_ts)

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

    origin = _resolve_allowed_origin(request)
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

    user_res = await db.execute(select(User).where(User.id == row.user_id))
    user = user_res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is unavailable.")

    await enforce_totp_if_enabled(db, user, payload.totp_code)

    row.consumed_at = now_ts
    await record_signin_event(db, user, "magic_link", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, "magic_link", request=request)
    await db.flush()
    return tokens


# --- Mobile Number Registration, Verification & SMS OTP Login ---


@router.post("/phone/link/request")
async def request_phone_link(
    payload: PhoneLinkRequest,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts, AuthChallenge.method != "password_reset"))

    if not settings.is_sms_configured() and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMS verification provider (Twilio) is not configured in production yet.",
        )

    normalized_phone = _normalize_phone(payload.phone)

    conflict_user = (
        await db.execute(
            select(User).where(User.phone == normalized_phone, User.id != current_user.id)
        )
    ).scalar_one_or_none()
    conflict_ver = (
        await db.execute(
            select(UserPhoneVerification).where(
                UserPhoneVerification.phone == normalized_phone,
                UserPhoneVerification.user_id != current_user.id,
            )
        )
    ).scalar_one_or_none()
    if conflict_user or conflict_ver:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already linked to another account.",
        )

    await _enforce_resend_cooldown(db, current_user.id, "phone_verify", now_ts)

    existing_ver = (
        await db.execute(
            select(UserPhoneVerification).where(UserPhoneVerification.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if existing_ver:
        existing_ver.phone = normalized_phone
        existing_ver.verified = False
        existing_ver.verified_at = None
        existing_ver.updated_at = now_ts
    else:
        db.add(
            UserPhoneVerification(
                user_id=current_user.id,
                phone=normalized_phone,
                verified=False,
                verified_at=None,
                updated_at=now_ts,
            )
        )

    challenge_id = str(uuid.uuid4())
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        AuthChallenge(
            id=challenge_id,
            user_id=current_user.id,
            method="phone_verify",
            token_hash=_hash_token(f"{normalized_phone}:{code}"),
            expires_at=now_ts + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()

    sent = await _send_auth_sms(
        normalized_phone,
        f"SmartCard AI: Your mobile verification code is {code}. Expires in 10 minutes.",
    )
    resp: dict[str, object] = {
        "challenge_id": challenge_id,
        "phone": normalized_phone,
        "expires_in": CHALLENGE_TTL_SECONDS,
    }
    if not sent and settings.ENVIRONMENT != "production":
        resp["dev_code"] = code
    return resp


@router.post("/phone/link/verify")
async def verify_phone_link(
    payload: PhoneLinkVerifyRequest,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    row = (
        await db.execute(
            select(AuthChallenge).where(
                AuthChallenge.id == payload.challenge_id,
                AuthChallenge.user_id == current_user.id,
                AuthChallenge.method == "phone_verify",
            )
        )
    ).scalar_one_or_none()
    if not row or row.consumed_at is not None or row.expires_at < now_ts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification code is invalid or expired.")

    if row.attempts >= MAX_OTP_ATTEMPTS:
        row.consumed_at = now_ts
        await db.flush()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many invalid verification attempts.")

    ver_row = (
        await db.execute(
            select(UserPhoneVerification).where(UserPhoneVerification.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not ver_row:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No pending phone verification found.")

    expected_hash = _hash_token(f"{ver_row.phone}:{payload.code.strip()}")
    if not hmac.compare_digest(row.token_hash, expected_hash):
        row.attempts += 1
        await db.flush()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid SMS verification code.")

    row.consumed_at = now_ts
    ver_row.verified = True
    ver_row.verified_at = now_ts
    ver_row.updated_at = now_ts
    current_user.phone = ver_row.phone
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.phone.verified",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.flush()
    return {"phone": ver_row.phone, "verified": True}


@router.delete("/phone")
async def unlink_phone(
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(delete(UserPhoneVerification).where(UserPhoneVerification.user_id == current_user.id))
    current_user.phone = None
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.phone.removed",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.flush()
    return {"phone": None, "verified": False}


@router.post("/sms/request")
async def request_sms_otp(
    payload: SmsOtpRequest,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts, AuthChallenge.method != "password_reset"))

    if not settings.is_sms_configured() and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMS OTP login is not configured in production yet.",
        )

    normalized_phone = _normalize_phone(payload.phone)
    challenge_id = str(uuid.uuid4())

    ver_row = (
        await db.execute(
            select(UserPhoneVerification).where(
                UserPhoneVerification.phone == normalized_phone,
                UserPhoneVerification.verified == True,  # noqa: E712
            )
        )
    ).scalar_one_or_none()
    if not ver_row:
        # Uniform response prevents mobile number enumeration
        return {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}

    user = (await db.execute(select(User).where(User.id == ver_row.user_id))).scalar_one_or_none()
    if not user or not user.is_active:
        return {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}

    await _enforce_resend_cooldown(db, user.id, "sms_otp", now_ts)

    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        AuthChallenge(
            id=challenge_id,
            user_id=user.id,
            method="sms_otp",
            token_hash=_hash_token(code),
            expires_at=now_ts + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()

    sent = await _send_auth_sms(
        normalized_phone,
        f"SmartCard AI: Your sign-in code is {code}. It expires in 10 minutes.",
    )
    resp: dict[str, object] = {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}
    if not sent and settings.ENVIRONMENT != "production":
        resp["dev_code"] = code
    return resp


@router.post("/sms/verify", response_model=TokenResponse)
async def verify_sms_otp(
    payload: SmsOtpVerifyRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    row = (
        await db.execute(
            select(AuthChallenge).where(
                AuthChallenge.id == payload.challenge_id,
                AuthChallenge.method == "sms_otp",
            )
        )
    ).scalar_one_or_none()
    if not row or row.consumed_at is not None or row.expires_at < now_ts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="SMS code is invalid or expired.")

    if row.attempts >= MAX_OTP_ATTEMPTS:
        row.consumed_at = now_ts
        await db.flush()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many invalid SMS OTP attempts.")

    if not hmac.compare_digest(row.token_hash, _hash_token(payload.code.strip())):
        row.attempts += 1
        await db.flush()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid SMS code.")

    user = (await db.execute(select(User).where(User.id == row.user_id))).scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is unavailable.")

    await enforce_totp_if_enabled(db, user, payload.totp_code)

    row.consumed_at = now_ts
    await record_signin_event(db, user, "sms_otp", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, "sms_otp", request=request)
    await db.flush()
    return tokens


# --- TOTP Authenticator (Encrypted at Rest & Enforced on Login) ---


@router.get("/totp/status")
async def totp_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = (
        await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    ).scalar_one_or_none()
    return {
        "enabled": bool(row and row.enabled),
        "pending_setup": bool(row and not row.enabled),
        "enforced_on_login": True,
        "encrypted_at_rest": True,
    }


@router.post("/totp/setup")
async def setup_totp(
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    secret_b32 = base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")
    encrypted_secret = encrypt_secret(secret_b32)
    res = await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    existing = res.scalar_one_or_none()
    if existing:
        existing.secret_b32 = encrypted_secret
        existing.enabled = False
        existing.created_at = int(time.time())
    else:
        db.add(
            UserTotp(
                user_id=current_user.id,
                secret_b32=encrypted_secret,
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
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    totp = res.scalar_one_or_none()
    if not totp or not verify_totp_code(decrypt_secret(totp.secret_b32), payload.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid authenticator code.")
    totp.enabled = True
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.totp.enabled",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.flush()
    return {"enabled": True}


@router.post("/totp/disable")
async def disable_totp(
    payload: TotpCodeRequest,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(UserTotp).where(UserTotp.user_id == current_user.id))
    totp = res.scalar_one_or_none()
    if not totp or not totp.enabled or not verify_totp_code(decrypt_secret(totp.secret_b32), payload.code):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid authenticator code.")
    await db.delete(totp)
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.totp.disabled",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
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
    if not totp or not verify_totp_code(decrypt_secret(totp.secret_b32), payload.code):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid authenticator code.")

    now_ts = int(time.time())
    replay_hash = _hash_token(f"{user.id}:{now_ts // 30}:{payload.code.strip()}")
    replay_res = await db.execute(
        select(AuthChallenge).where(
            AuthChallenge.user_id == user.id,
            AuthChallenge.method == "totp_step",
            AuthChallenge.token_hash == replay_hash,
            AuthChallenge.expires_at >= now_ts,
        )
    )
    if replay_res.scalar_one_or_none() is not None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authenticator code already used.")
    db.add(
        AuthChallenge(
            id=str(uuid.uuid4()),
            user_id=user.id,
            method="totp_step",
            token_hash=replay_hash,
            expires_at=now_ts + 90,
            consumed_at=now_ts,
        )
    )

    await record_signin_event(db, user, "totp", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, "totp", request=request)
    await db.flush()
    return tokens


# --- 2FA Backup & Recovery Codes ---


@router.post("/recovery-codes/generate")
async def generate_recovery_codes(
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(UserRecoveryCode).where(UserRecoveryCode.user_id == current_user.id))

    plaintext_codes: list[str] = []
    for _ in range(RECOVERY_CODE_COUNT):
        raw_hex = secrets.token_hex(4).upper()
        formatted = f"{raw_hex[:4]}-{raw_hex[4:]}"
        plaintext_codes.append(formatted)
        db.add(
            UserRecoveryCode(
                id=str(uuid.uuid4()),
                user_id=current_user.id,
                code_hash=_hash_token(_normalize_recovery_code(formatted)),
                created_at=now_ts,
            )
        )
    await db.flush()
    return {"codes": plaintext_codes, "remaining": len(plaintext_codes)}


@router.get("/recovery-codes/status")
async def recovery_codes_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(UserRecoveryCode).where(
            UserRecoveryCode.user_id == current_user.id,
            UserRecoveryCode.used_at.is_(None),
        )
    )
    remaining = len(res.scalars().all())
    return {"remaining": remaining}


@router.post("/recovery-codes/login", response_model=TokenResponse)
async def login_with_recovery_code(
    payload: RecoveryCodeLoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")

    normalized = _normalize_recovery_code(payload.recovery_code)
    code_hash = _hash_token(normalized)
    rc_res = await db.execute(
        select(UserRecoveryCode).where(
            UserRecoveryCode.user_id == user.id,
            UserRecoveryCode.code_hash == code_hash,
            UserRecoveryCode.used_at.is_(None),
        )
    )
    rc_row = rc_res.scalar_one_or_none()
    if not rc_row:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or already used recovery code.")

    rc_row.used_at = int(time.time())
    await record_signin_event(db, user, "recovery_code", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, "recovery_code", request=request)
    await db.flush()
    return tokens


# --- Quick PIN / Passcode Unlock (Registered, Unregistered & Guest Support) ---


@router.get("/pin/status")
async def get_quick_pin_status(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    is_guest = current_user.email.endswith("@guest.smartcard.ai")
    is_pin_session = False
    if credentials is not None:
        try:
            payload = decode_token(credentials.credentials)
            if payload.get("is_guest"):
                is_guest = True
            if payload.get("amr") == ["pin"]:
                is_pin_session = True
        except JWTError:
            pass

    requires_strong_auth = is_pin_session
    res = await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == current_user.id))
    pin_row = res.scalar_one_or_none()
    if not pin_row:
        return {
            "enabled": False,
            "updated_at": None,
            "failed_attempts": 0,
            "max_attempts": MAX_PIN_ATTEMPTS,
            "is_locked": False,
            "locked_until": None,
            "lockout_remaining_seconds": 0,
            "requires_strong_auth": requires_strong_auth,
            "is_guest": is_guest,
        }

    is_locked = bool(pin_row.locked_until and pin_row.locked_until > now_ts)
    remaining = max(0, pin_row.locked_until - now_ts) if is_locked and pin_row.locked_until else 0
    return {
        "enabled": True,
        "updated_at": pin_row.updated_at,
        "failed_attempts": pin_row.failed_attempts,
        "max_attempts": MAX_PIN_ATTEMPTS,
        "is_locked": is_locked,
        "locked_until": pin_row.locked_until if is_locked else None,
        "lockout_remaining_seconds": remaining,
        "requires_strong_auth": requires_strong_auth,
        "is_guest": is_guest,
    }


@router.post("/pin/setup")
async def setup_quick_pin(
    payload: QuickPinSetupRequest,
    current_user: User = Depends(require_non_pin_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    pin_hash = get_password_hash(payload.pin)
    res = await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == current_user.id))
    existing = res.scalar_one_or_none()
    if existing:
        existing.pin_hash = pin_hash
        existing.failed_attempts = 0
        existing.locked_until = None
        existing.updated_at = now_ts
    else:
        db.add(
            UserQuickPin(
                user_id=current_user.id,
                pin_hash=pin_hash,
                failed_attempts=0,
                locked_until=None,
                updated_at=now_ts,
            )
        )
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.quick_pin.updated",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.flush()
    return {
        "enabled": True,
        "updated_at": now_ts,
        "failed_attempts": 0,
        "max_attempts": MAX_PIN_ATTEMPTS,
        "is_locked": False,
        "locked_until": None,
        "lockout_remaining_seconds": 0,
    }


@router.delete("/pin")
async def disable_quick_pin(
    current_user: User = Depends(require_non_pin_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(delete(UserQuickPin).where(UserQuickPin.user_id == current_user.id))
    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.quick_pin.disabled",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.flush()
    return {"enabled": False}


@router.post("/pin/activate", response_model=TokenResponse)
async def activate_quick_pin(
    payload: QuickPinActivateRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Enable Quick PIN in one step for EITHER a registered OR an unregistered email account."""
    now_ts = int(time.time())
    normalized_email = payload.email.lower()
    res = await db.execute(select(User).where(User.email == normalized_email))
    user = res.scalar_one_or_none()

    if user is not None:
        if not user.is_active:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")
        if not verify_password(payload.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password. Enter your existing account password to activate Quick PIN.",
            )
        await enforce_totp_if_enabled(db, user, payload.totp_code)
    else:
        if not payload.consent_data_processing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Data processing consent is required under DPDP guidelines.",
            )
        display_name = (payload.full_name or normalized_email.split("@")[0]).strip()
        user = User(
            email=normalized_email,
            hashed_password=get_password_hash(payload.password),
            full_name=display_name or "SmartCard User",
            consent_data_processing=True,
            consent_marketing=False,
            is_verified=True,
        )
        db.add(user)
        await db.flush()
        db.add(UserPreferences(user_id=user.id, upi_only_mode=False))
        db.add(
            AuditLog(
                user_id=user.id,
                action="user.registered.quick_pin",
                resource_type="user",
                resource_id=str(user.id),
                ip_address=request.client.host if request.client else None,
            )
        )

    pin_hash = get_password_hash(payload.pin)
    existing_pin = (
        await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == user.id))
    ).scalar_one_or_none()
    if existing_pin:
        existing_pin.pin_hash = pin_hash
        existing_pin.failed_attempts = 0
        existing_pin.locked_until = None
        existing_pin.updated_at = now_ts
    else:
        db.add(
            UserQuickPin(
                user_id=user.id,
                pin_hash=pin_hash,
                failed_attempts=0,
                locked_until=None,
                updated_at=now_ts,
            )
        )

    await record_signin_event(db, user, "password", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, "password", request=request)
    await db.flush()
    return tokens


@router.post("/pin/login", response_model=TokenResponse)
async def login_with_quick_pin(
    payload: QuickPinLoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    res = await db.execute(select(User).where(User.email == payload.email.lower()))
    user = res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or Quick PIN.")

    pin_res = await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == user.id))
    pin_row = pin_res.scalar_one_or_none()
    if not pin_row:
        # Uniform 401 prevents account/PIN enumeration
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or Quick PIN.")

    if pin_row.locked_until and pin_row.locked_until > now_ts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Quick PIN temporarily locked due to too many failed attempts. Try again later or use your password.",
        )

    if not verify_password(payload.pin, pin_row.pin_hash):
        pin_row.failed_attempts += 1
        if pin_row.failed_attempts >= MAX_PIN_ATTEMPTS:
            pin_row.locked_until = now_ts + PIN_LOCKOUT_SECONDS
        await db.flush()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or Quick PIN.")

    await enforce_totp_if_enabled(db, user, payload.totp_code)

    pin_row.failed_attempts = 0
    pin_row.locked_until = None
    await record_signin_event(db, user, "quick_pin", request.client.host if request.client else None)
    extra: dict[str, object] = {"amr": ["pin"]}
    if user.email.endswith("@guest.smartcard.ai"):
        extra["is_guest"] = True
        extra["scope"] = "guest:read"
    tokens = await _issue_session_tokens(
        db,
        user,
        "quick_pin",
        request=request,
        expires_minutes=30,
        extra_claims=extra,
    )
    await db.flush()
    return tokens


# --- Password Change & Password Recovery ---


@router.post("/password/change")
async def change_password(
    payload: PasswordChangeRequest,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from your current password.",
        )

    current_user.hashed_password = get_password_hash(payload.new_password)
    now_ts = int(time.time())
    current_sid = _extract_current_sid(credentials)

    # Revoke all other sessions after a password change
    other_sessions = (
        await db.execute(
            select(UserSession).where(
                UserSession.user_id == current_user.id,
                UserSession.revoked_at.is_(None),
            )
        )
    ).scalars().all()
    for sess in other_sessions:
        if current_sid and sess.id == current_sid:
            continue
        sess.revoked_at = now_ts

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.password.changed",
            resource_type="user",
            resource_id=str(current_user.id),
        )
    )
    await db.flush()
    return {"changed": True}


@router.post("/password/reset/request")
async def request_password_reset(
    payload: EmailChallengeRequest,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    await db.execute(delete(AuthChallenge).where(AuthChallenge.expires_at < now_ts, AuthChallenge.method != "password_reset"))

    if not settings.RESEND_API_KEY and settings.ENVIRONMENT == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Password recovery email delivery is not configured in production yet.",
        )

    challenge_id = str(uuid.uuid4())
    user = (
        await db.execute(select(User).where(User.email == payload.email.lower()))
    ).scalar_one_or_none()
    if not user or not user.is_active or user.email.endswith("@guest.smartcard.ai"):
        return {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}

    await _enforce_resend_cooldown(db, user.id, "password_reset", now_ts)

    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(
        AuthChallenge(
            id=challenge_id,
            user_id=user.id,
            method="password_reset",
            token_hash=_hash_token(code),
            expires_at=now_ts + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()

    sent = await _send_auth_email(
        user.email,
        "SmartCard AI Password Reset Code",
        f"<p>Your password reset code is <strong>{code}</strong>. It expires in 10 minutes.</p>",
    )
    resp: dict[str, object] = {"challenge_id": challenge_id, "expires_in": CHALLENGE_TTL_SECONDS}
    if not sent and settings.ENVIRONMENT != "production":
        resp["dev_code"] = code
    return resp


@router.post("/password/reset/confirm")
async def confirm_password_reset(
    payload: PasswordResetConfirmRequest,
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    row = (
        await db.execute(
            select(AuthChallenge).where(
                AuthChallenge.id == payload.challenge_id,
                AuthChallenge.method == "password_reset",
            )
        )
    ).scalar_one_or_none()
    if not row or row.consumed_at is not None or row.expires_at < now_ts:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset code is invalid or expired.")

    if row.attempts >= MAX_OTP_ATTEMPTS:
        row.consumed_at = now_ts
        await db.flush()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many invalid reset attempts.")

    if not hmac.compare_digest(row.token_hash, _hash_token(payload.code.strip())):
        row.attempts += 1
        await db.flush()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid reset code.")

    user = (await db.execute(select(User).where(User.id == row.user_id))).scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is unavailable.")

    row.consumed_at = now_ts
    user.hashed_password = get_password_hash(payload.new_password)
    user.session_version += 1

    # Revoke all active sessions after password reset
    sessions = (
        await db.execute(
            select(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        )
    ).scalars().all()
    for sess in sessions:
        sess.revoked_at = now_ts

    db.add(
        AuditLog(
            user_id=user.id,
            action="user.password.reset",
            resource_type="user",
            resource_id=str(user.id),
        )
    )
    await db.flush()
    return {"reset": True}


# --- Active Sessions & Device Management ---


@router.get("/sessions")
async def list_sessions(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    current_sid = _extract_current_sid(credentials)
    rows = (
        await db.execute(
            select(UserSession)
            .where(
                UserSession.user_id == current_user.id,
                UserSession.revoked_at.is_(None),
                UserSession.expires_at >= now_ts,
            )
            .order_by(UserSession.created_at.desc())
        )
    ).scalars().all()
    return {
        "items": [
            {
                "id": r.id,
                "auth_method": r.auth_method,
                "ip_address": r.ip_address,
                "user_agent": r.user_agent,
                "created_at": r.created_at,
                "last_seen_at": r.last_seen_at,
                "expires_at": r.expires_at,
                "is_current": bool(current_sid and r.id == current_sid),
            }
            for r in rows
        ]
    }


@router.delete("/sessions/{session_id}")
async def revoke_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = (
        await db.execute(
            select(UserSession).where(
                UserSession.id == session_id,
                UserSession.user_id == current_user.id,
                UserSession.revoked_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active session not found.")
    row.revoked_at = int(time.time())
    await db.flush()
    return {"revoked": True, "id": session_id}


@router.post("/sessions/revoke-others")
async def revoke_other_sessions(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    current_sid = _extract_current_sid(credentials)
    rows = (
        await db.execute(
            select(UserSession).where(
                UserSession.user_id == current_user.id,
                UserSession.revoked_at.is_(None),
            )
        )
    ).scalars().all()
    revoked_count = 0
    for r in rows:
        if current_sid and r.id == current_sid:
            continue
        r.revoked_at = now_ts
        revoked_count += 1
    await db.flush()
    return {"revoked_count": revoked_count}


# --- Personal API Keys / PATs (X-API-Key) ---


@router.post("/api-keys", status_code=status.HTTP_201_CREATED)
async def create_api_key(
    payload: ApiKeyCreateRequest,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    raw_key = f"sc_live_{secrets.token_urlsafe(32)}"
    key_id = str(uuid.uuid4())
    now_ts = int(time.time())
    db.add(
        UserApiKey(
            id=key_id,
            user_id=current_user.id,
            name=payload.name.strip(),
            key_prefix=raw_key[:16],
            key_hash=_hash_token(raw_key),
            created_at=now_ts,
        )
    )
    await db.flush()
    return {
        "id": key_id,
        "name": payload.name.strip(),
        "key_prefix": raw_key[:16],
        "api_key": raw_key,
        "created_at": now_ts,
    }


@router.get("/api-keys")
async def list_api_keys(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(UserApiKey).where(
            UserApiKey.user_id == current_user.id,
            UserApiKey.revoked_at.is_(None),
        )
    )
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": r.id,
                "name": r.name,
                "key_prefix": r.key_prefix,
                "created_at": r.created_at,
                "last_used_at": r.last_used_at,
            }
            for r in rows
        ]
    }


@router.delete("/api-keys/{key_id}")
async def revoke_api_key(
    key_id: str,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(UserApiKey).where(
            UserApiKey.id == key_id,
            UserApiKey.user_id == current_user.id,
            UserApiKey.revoked_at.is_(None),
        )
    )
    row = res.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API key not found.")
    row.revoked_at = int(time.time())
    await db.flush()
    return {"revoked": True, "id": key_id}


# --- Social Login (OAuth 2.0 / OIDC: Google & GitHub) ---


@router.get("/oauth/{provider}/start")
async def oauth_start(provider: str, request: Request):
    provider_clean = provider.strip().lower()
    origin = _resolve_allowed_origin(request)
    redirect_uri = f"{origin}/auth?oauth_provider={provider_clean}"

    if provider_clean == "google":
        if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Google OAuth is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Railway.",
            )
        verifier, challenge = _make_pkce_pair()
        state = _sign_oauth_state("google", redirect_uri, code_verifier=verifier)
        params = urlencode(
            {
                "client_id": settings.GOOGLE_CLIENT_ID,
                "redirect_uri": redirect_uri,
                "response_type": "code",
                "scope": "openid email profile",
                "state": state,
                "code_challenge": challenge,
                "code_challenge_method": "S256",
                "prompt": "select_account",
            }
        )
        return {"authorize_url": f"https://accounts.google.com/o/oauth2/v2/auth?{params}", "state": state}

    if provider_clean == "github":
        if not settings.GITHUB_CLIENT_ID or not settings.GITHUB_CLIENT_SECRET:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="GitHub OAuth is not configured yet. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in Railway.",
            )
        state = _sign_oauth_state("github", redirect_uri)
        params = urlencode(
            {
                "client_id": settings.GITHUB_CLIENT_ID,
                "redirect_uri": redirect_uri,
                "scope": "read:user user:email",
                "state": state,
            }
        )
        return {"authorize_url": f"https://github.com/login/oauth/authorize?{params}", "state": state}

    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported OAuth provider.")


@router.post("/oauth/{provider}/callback", response_model=TokenResponse)
async def oauth_callback(
    provider: str,
    payload: OAuthCallbackRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    provider_clean = provider.strip().lower()
    redirect_uri, code_verifier = _verify_oauth_state(payload.state, provider_clean)
    email: Optional[str] = None
    full_name: str = "SmartCard User"

    async with httpx.AsyncClient(timeout=15.0) as client:
        if provider_clean == "google":
            if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google OAuth not configured.")
            token_resp = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": payload.code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                    **({"code_verifier": code_verifier} if code_verifier else {}),
                },
            )
            if token_resp.status_code != 200:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google OAuth token exchange failed.")
            access_tok = token_resp.json().get("access_token")
            info_resp = await client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_tok}"},
            )
            if info_resp.status_code != 200:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Failed to fetch Google profile.")
            info = info_resp.json()
            if not info.get("email") or not info.get("email_verified", False):
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Verified Google email required.")
            email = str(info["email"]).lower()
            full_name = str(info.get("name") or email.split("@")[0])

        elif provider_clean == "github":
            if not settings.GITHUB_CLIENT_ID or not settings.GITHUB_CLIENT_SECRET:
                raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="GitHub OAuth not configured.")
            token_resp = await client.post(
                "https://github.com/login/oauth/access_token",
                headers={"Accept": "application/json"},
                data={
                    "code": payload.code,
                    "client_id": settings.GITHUB_CLIENT_ID,
                    "client_secret": settings.GITHUB_CLIENT_SECRET,
                    "redirect_uri": redirect_uri,
                },
            )
            if token_resp.status_code != 200 or not token_resp.json().get("access_token"):
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="GitHub OAuth token exchange failed.")
            access_tok = token_resp.json()["access_token"]
            gh_headers = {"Authorization": f"Bearer {access_tok}", "Accept": "application/vnd.github+json"}
            user_resp = await client.get("https://api.github.com/user", headers=gh_headers)
            emails_resp = await client.get("https://api.github.com/user/emails", headers=gh_headers)
            if user_resp.status_code != 200 or emails_resp.status_code != 200:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Failed to fetch GitHub profile.")
            gh_user = user_resp.json()
            verified_emails = [e["email"] for e in emails_resp.json() if e.get("verified") and e.get("primary")]
            if not verified_emails:
                verified_emails = [e["email"] for e in emails_resp.json() if e.get("verified")]
            if not verified_emails:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Verified GitHub email required.")
            email = str(verified_emails[0]).lower()
            full_name = str(gh_user.get("name") or gh_user.get("login") or email.split("@")[0])
        else:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported OAuth provider.")

    res = await db.execute(select(User).where(User.email == email))
    user = res.scalar_one_or_none()
    if user is None:
        user = User(
            email=email,
            hashed_password=get_password_hash(secrets.token_urlsafe(32)),
            full_name=full_name,
            is_active=True,
            consent_data_processing=True,
        )
        db.add(user)
        await db.flush()
    elif not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")

    await record_signin_event(db, user, f"oauth_{provider_clean}", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(db, user, f"oauth_{provider_clean}", request=request)
    await db.flush()
    return tokens


# --- Guest / Anonymous Exploration Session & Guest Upgrade ---


@router.post("/guest", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def create_guest_session(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    guest_suffix = secrets.token_hex(6)
    guest_email = f"guest_{guest_suffix}@guest.smartcard.ai"
    guest_user = User(
        email=guest_email,
        hashed_password=get_password_hash(secrets.token_urlsafe(32)),
        full_name="Guest Explorer",
        is_active=True,
        consent_data_processing=True,
    )
    db.add(guest_user)
    await db.flush()
    await record_signin_event(db, guest_user, "guest", request.client.host if request.client else None)
    tokens = await _issue_session_tokens(
        db,
        guest_user,
        "guest",
        request=request,
        expires_minutes=240,
        extra_claims={"is_guest": True, "scope": "guest:read"},
    )
    await db.flush()
    return tokens


@router.post("/guest/upgrade", response_model=TokenResponse)
async def upgrade_guest_account(
    payload: GuestUpgradeRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upgrade an active Guest session to a permanent registered account (with optional Quick PIN)."""
    if not current_user.email.endswith("@guest.smartcard.ai"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only guest sessions can be upgraded.")
    if not payload.consent_data_processing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Data processing consent is required under DPDP guidelines.",
        )

    target_email = payload.email.lower()
    existing = (await db.execute(select(User).where(User.email == target_email))).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    current_user.email = target_email
    current_user.full_name = payload.full_name.strip()
    current_user.hashed_password = get_password_hash(payload.password)
    current_user.is_verified = True
    current_user.consent_data_processing = True

    if payload.quick_pin:
        now_ts = int(time.time())
        pin_hash = get_password_hash(payload.quick_pin)
        existing_pin = (
            await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == current_user.id))
        ).scalar_one_or_none()
        if existing_pin:
            existing_pin.pin_hash = pin_hash
            existing_pin.failed_attempts = 0
            existing_pin.locked_until = None
            existing_pin.updated_at = now_ts
        else:
            db.add(
                UserQuickPin(
                    user_id=current_user.id,
                    pin_hash=pin_hash,
                    failed_attempts=0,
                    locked_until=None,
                    updated_at=now_ts,
                )
            )

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="user.guest.upgraded",
            resource_type="user",
            resource_id=str(current_user.id),
            ip_address=request.client.host if request.client else None,
        )
    )
    tokens = await _issue_session_tokens(db, current_user, "password", request=request)
    await db.flush()
    return tokens
