import base64
import hashlib
import hmac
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
from jose import JWTError, jwt
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    bearer_scheme,
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    require_strong_authenticated_user,
    get_password_hash,
    verify_password,
)
from app.db.base import get_db
from app.models.auth_methods import (
    AuthChallenge,
    UserApiKey,
    UserQuickPin,
    UserRecoveryCode,
    UserTotp,
)
from app.models.users import User
from app.schemas.schemas import TokenResponse
from app.services.auth_notifications import record_signin_event

router = APIRouter(prefix="/auth", tags=["Authentication Methods"])

CHALLENGE_TTL_SECONDS = 600
MAX_OTP_ATTEMPTS = 5
MAX_PIN_ATTEMPTS = 5
PIN_LOCKOUT_SECONDS = 900
RECOVERY_CODE_COUNT = 10


def _hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _normalize_recovery_code(raw: str) -> str:
    return raw.strip().upper().replace(" ", "").replace("-", "")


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


def _issue_tokens(user: User, expires_minutes: Optional[int] = None, extra_claims: Optional[dict] = None) -> TokenResponse:
    token_data: dict[str, object] = {"sub": str(user.id), "email": user.email}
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
        payload = jwt.decode(state, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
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


class RecoveryCodeLoginRequest(BaseModel):
    email: EmailStr
    password: str
    recovery_code: str = Field(min_length=6, max_length=24)


class QuickPinSetupRequest(BaseModel):
    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class QuickPinLoginRequest(BaseModel):
    email: EmailStr
    pin: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


class ApiKeyCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)


class OAuthCallbackRequest(BaseModel):
    code: str = Field(min_length=4)
    state: str = Field(min_length=16)


@router.get("/capabilities")
async def auth_capabilities():
    return {
        "passkeys_enabled": True,
        "totp_enabled": True,
        "email_auth_enabled": bool(settings.RESEND_API_KEY) or settings.ENVIRONMENT != "production",
        "google_oauth_enabled": bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET),
        "github_oauth_enabled": bool(settings.GITHUB_CLIENT_ID and settings.GITHUB_CLIENT_SECRET),
        "recovery_codes_enabled": True,
        "quick_pin_enabled": True,
        "api_keys_enabled": True,
        "guest_mode_enabled": True,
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
    current_user: User = Depends(require_strong_authenticated_user),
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
    current_user: User = Depends(require_strong_authenticated_user),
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
    current_user: User = Depends(require_strong_authenticated_user),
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

    # Prevent TOTP replay within the same 30-second step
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
    await db.flush()
    return _issue_tokens(user)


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
    await db.flush()
    return _issue_tokens(user)


# --- Quick PIN / Passcode Unlock ---


@router.get("/pin/status")
async def get_quick_pin_status(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    now_ts = int(time.time())
    is_guest = current_user.email.endswith("@guest.smartcard.ai")
    requires_strong_auth = is_guest
    if not requires_strong_auth and credentials is not None:
        try:
            payload = decode_token(credentials.credentials)
            if payload.get("is_guest") or payload.get("amr") == ["pin"]:
                requires_strong_auth = True
        except JWTError:
            pass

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
    current_user: User = Depends(require_strong_authenticated_user),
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
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    await db.execute(delete(UserQuickPin).where(UserQuickPin.user_id == current_user.id))
    await db.flush()
    return {"enabled": False}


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
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or PIN.")

    pin_res = await db.execute(select(UserQuickPin).where(UserQuickPin.user_id == user.id))
    pin_row = pin_res.scalar_one_or_none()
    if not pin_row:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Quick PIN is not enabled for this account.")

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
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or PIN.")

    pin_row.failed_attempts = 0
    pin_row.locked_until = None
    await record_signin_event(db, user, "quick_pin", request.client.host if request.client else None)
    await db.flush()
    return _issue_tokens(user, expires_minutes=30, extra_claims={"amr": ["pin"]})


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
    await db.flush()
    return _issue_tokens(user)


# --- Guest / Anonymous Exploration Session ---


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
    await db.flush()
    return _issue_tokens(guest_user, expires_minutes=240, extra_claims={"is_guest": True, "scope": "guest:read"})
