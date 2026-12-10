import json
import secrets
import time
import uuid
from typing import Any
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, bytes_to_base64url
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    create_user_session,
    get_current_user,
    require_strong_authenticated_user,
    verify_password,
)
from app.db.base import get_db
from app.models.passkeys import Passkey, PasskeyChallenge
from app.models.users import User
from app.schemas.schemas import TokenResponse
from app.services.auth_notifications import record_signin_event

router = APIRouter(prefix="/auth/passkeys", tags=["Passkeys"])

CHALLENGE_TTL_SECONDS = 300


class PasskeyRegisterOptionsRequest(BaseModel):
    password: str


class PasskeyVerifyRequest(BaseModel):
    challenge_id: str
    credential: dict[str, Any]


def _resolve_origin_and_rp_id(request: Request) -> tuple[str, str]:
    raw_origin = (request.headers.get("origin") or "").strip().rstrip("/")
    allowed = {o.strip().rstrip("/") for o in settings.ALLOWED_ORIGINS if o.strip()}
    if not raw_origin:
        if settings.ENVIRONMENT == "production":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Origin header is required for passkey operations.",
            )
        raw_origin = "http://localhost:3000"
    elif raw_origin not in allowed:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Origin is not allowed for passkey authentication.",
        )

    parsed = urlparse(raw_origin)
    if not parsed.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid origin for passkey authentication.",
        )
    return raw_origin, parsed.hostname


async def _consume_challenge(
    db: AsyncSession,
    challenge_id: str,
    purpose: str,
    user_id: uuid.UUID | None = None,
) -> PasskeyChallenge:
    now_ts = int(time.time())
    await db.execute(delete(PasskeyChallenge).where(PasskeyChallenge.expires_at < now_ts))
    res = await db.execute(
        select(PasskeyChallenge).where(
            PasskeyChallenge.id == challenge_id,
            PasskeyChallenge.purpose == purpose,
        )
    )
    row = res.scalar_one_or_none()
    if not row or row.expires_at < now_ts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passkey challenge is invalid or expired.",
        )
    if user_id is not None and row.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Passkey challenge does not match the current user.",
        )
    await db.delete(row)
    await db.flush()
    return row


@router.get("")
async def list_passkeys(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(Passkey).where(Passkey.user_id == current_user.id))
    rows = res.scalars().all()
    return {
        "items": [
            {
                "id": bytes_to_base64url(row.credential_id),
                "rp_id": row.rp_id,
                "sign_count": row.sign_count,
            }
            for row in rows
        ]
    }


@router.delete("/{credential_id_b64}")
async def delete_passkey(
    credential_id_b64: str,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        cred_bytes = base64url_to_bytes(credential_id_b64)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid passkey identifier.") from exc

    res = await db.execute(
        select(Passkey).where(Passkey.credential_id == cred_bytes, Passkey.user_id == current_user.id)
    )
    row = res.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Passkey not found.")
    await db.delete(row)
    await db.flush()
    return {"deleted": True, "id": credential_id_b64}


@router.post("/register/options")
async def register_options(
    payload: PasskeyRegisterOptionsRequest,
    request: Request,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    if not verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid password.",
        )
    origin, rp_id = _resolve_origin_and_rp_id(request)

    existing_res = await db.execute(
        select(Passkey).where(Passkey.user_id == current_user.id, Passkey.rp_id == rp_id)
    )
    exclude = [
        PublicKeyCredentialDescriptor(id=pk.credential_id)
        for pk in existing_res.scalars().all()
    ]

    challenge_bytes = secrets.token_bytes(32)
    options = generate_registration_options(
        rp_id=rp_id,
        rp_name=settings.APP_NAME,
        user_id=current_user.id.bytes,
        user_name=current_user.email,
        user_display_name=current_user.full_name or current_user.email,
        challenge=challenge_bytes,
        exclude_credentials=exclude,
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.PREFERRED,
            user_verification=UserVerificationRequirement.PREFERRED,
        ),
    )

    challenge_id = str(uuid.uuid4())
    db.add(
        PasskeyChallenge(
            id=challenge_id,
            purpose="register",
            origin=origin,
            user_id=current_user.id,
            challenge=challenge_bytes,
            expires_at=int(time.time()) + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()
    return {"challenge_id": challenge_id, "options": json.loads(options_to_json(options))}


@router.post("/register/verify")
async def register_verify(
    payload: PasskeyVerifyRequest,
    current_user: User = Depends(require_strong_authenticated_user),
    db: AsyncSession = Depends(get_db),
):
    challenge_row = await _consume_challenge(
        db, payload.challenge_id, "register", user_id=current_user.id
    )
    rp_id = urlparse(challenge_row.origin).hostname or ""
    try:
        verified = verify_registration_response(
            credential=payload.credential,
            expected_challenge=challenge_row.challenge,
            expected_rp_id=rp_id,
            expected_origin=challenge_row.origin,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Passkey registration verification failed: {exc}",
        ) from exc

    db.add(
        Passkey(
            credential_id=verified.credential_id,
            user_id=current_user.id,
            rp_id=rp_id,
            public_key=verified.credential_public_key,
            sign_count=verified.sign_count,
        )
    )
    await db.flush()
    return {"status": "registered"}


@router.post("/login/options")
async def login_options(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    origin, rp_id = _resolve_origin_and_rp_id(request)
    challenge_bytes = secrets.token_bytes(32)
    options = generate_authentication_options(
        rp_id=rp_id,
        challenge=challenge_bytes,
        user_verification=UserVerificationRequirement.PREFERRED,
    )
    challenge_id = str(uuid.uuid4())
    db.add(
        PasskeyChallenge(
            id=challenge_id,
            purpose="login",
            origin=origin,
            user_id=None,
            challenge=challenge_bytes,
            expires_at=int(time.time()) + CHALLENGE_TTL_SECONDS,
        )
    )
    await db.flush()
    return {"challenge_id": challenge_id, "options": json.loads(options_to_json(options))}


@router.post("/login/verify", response_model=TokenResponse)
async def login_verify(
    payload: PasskeyVerifyRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    challenge_row = await _consume_challenge(db, payload.challenge_id, "login")
    rp_id = urlparse(challenge_row.origin).hostname or ""

    raw_id_b64 = payload.credential.get("rawId") or payload.credential.get("id")
    if not isinstance(raw_id_b64, str) or not raw_id_b64:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing credential identifier.",
        )
    try:
        cred_id = base64url_to_bytes(raw_id_b64)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid credential identifier.",
        ) from exc

    pk_res = await db.execute(
        select(Passkey).where(Passkey.credential_id == cred_id, Passkey.rp_id == rp_id)
    )
    passkey = pk_res.scalar_one_or_none()
    if not passkey:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Passkey is not registered for this site.",
        )

    try:
        verified = verify_authentication_response(
            credential=payload.credential,
            expected_challenge=challenge_row.challenge,
            expected_rp_id=rp_id,
            expected_origin=challenge_row.origin,
            credential_public_key=passkey.public_key,
            credential_current_sign_count=passkey.sign_count,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Passkey verification failed: {exc}",
        ) from exc

    passkey.sign_count = verified.new_sign_count

    user_res = await db.execute(select(User).where(User.id == passkey.user_id))
    user = user_res.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is unavailable.",
        )

    await record_signin_event(
        db, user, "passkey", request.client.host if request.client else None
    )
    sid = await create_user_session(db, user.id, "passkey", request)
    await db.flush()

    token_data = {"sub": str(user.id), "email": user.email, "sid": sid, "session_version": user.session_version}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
