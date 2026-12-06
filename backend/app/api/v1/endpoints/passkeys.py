import json
from datetime import datetime, timezone
from time import time
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from webauthn import (
    base64url_to_bytes,
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token, get_current_user, verify_password
from app.db.base import get_db
from app.models.passkeys import Passkey, PasskeyChallenge
from app.models.users import User
from app.schemas.schemas import TokenResponse

router = APIRouter(prefix="/passkeys", tags=["Passkeys"])


class PasswordConfirmation(BaseModel):
    password: str = Field(min_length=1, max_length=256)


class CredentialResponse(BaseModel):
    challenge_id: str = Field(min_length=36, max_length=36)
    credential: dict


def relying_party(request: Request) -> tuple[str, str]:
    origin = request.headers.get("origin", "")
    host = urlsplit(origin).hostname
    if not host or origin not in settings.ALLOWED_ORIGINS:
        raise HTTPException(403, "Passkeys are unavailable on this origin.")
    return origin, host


async def issue(db, options, origin, purpose, user_id=None):
    now = int(time())
    await db.execute(delete(PasskeyChallenge).where(PasskeyChallenge.expires_at < now))
    challenge_id = str(uuid4())
    db.add(PasskeyChallenge(id=challenge_id, origin=origin, user_id=user_id, purpose=purpose,
                            challenge=options.challenge, expires_at=now + 120))
    return {"challenge_id": challenge_id, "options": json.loads(options_to_json(options))}


async def consume(db, payload, origin, purpose, user_id=None):
    result = await db.execute(delete(PasskeyChallenge).where(
        PasskeyChallenge.id == payload.challenge_id,
        PasskeyChallenge.origin == origin,
        PasskeyChallenge.purpose == purpose,
        PasskeyChallenge.user_id == user_id,
        PasskeyChallenge.expires_at >= int(time()),
    ).returning(PasskeyChallenge.challenge))
    challenge = result.scalar_one_or_none()
    # Commit consumption before verification so a failed response cannot reuse it.
    await db.commit()
    if challenge is None:
        raise HTTPException(400, "Passkey request expired. Start again.")
    return challenge


@router.post("/register/options")
async def registration_options(payload: PasswordConfirmation, request: Request,
                               user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    origin, rp_id = relying_party(request)
    if user.email == "demo@smartcard.ai" or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(403, "A personal account and your current password are required.")
    credentials = await db.scalars(select(Passkey.credential_id).where(
        Passkey.user_id == user.id, Passkey.rp_id == rp_id,
    ))
    options = generate_registration_options(
        rp_id=rp_id, rp_name="SmartCard AI", user_id=user.id.bytes, user_name=user.email,
        timeout=120_000,
        exclude_credentials=[PublicKeyCredentialDescriptor(id=key) for key in credentials],
        authenticator_selection=AuthenticatorSelectionCriteria(
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
    )
    return await issue(db, options, origin, "register", user.id)


@router.post("/register/verify", status_code=201)
async def registration_verify(payload: CredentialResponse, request: Request,
                              user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    origin, rp_id = relying_party(request)
    challenge = await consume(db, payload, origin, "register", user.id)
    try:
        verified = verify_registration_response(
            credential=payload.credential, expected_challenge=challenge,
            expected_origin=origin, expected_rp_id=rp_id, require_user_verification=True,
        )
        db.add(Passkey(credential_id=verified.credential_id, user_id=user.id, rp_id=rp_id,
                       public_key=verified.credential_public_key, sign_count=verified.sign_count))
        await db.flush()
    except (WebAuthnException, ValueError, TypeError, IntegrityError):
        raise HTTPException(400, "The passkey could not be registered.") from None
    return {"registered": True}


@router.post("/login/options")
async def login_options(request: Request, db: AsyncSession = Depends(get_db)):
    origin, rp_id = relying_party(request)
    options = generate_authentication_options(
        rp_id=rp_id, timeout=120_000, user_verification=UserVerificationRequirement.REQUIRED,
    )
    return await issue(db, options, origin, "login")


@router.post("/login/verify", response_model=TokenResponse)
async def login_verify(payload: CredentialResponse, request: Request, db: AsyncSession = Depends(get_db)):
    origin, rp_id = relying_party(request)
    challenge = await consume(db, payload, origin, "login")
    try:
        credential_id = base64url_to_bytes(payload.credential["rawId"])
        key = await db.scalar(select(Passkey).where(
            Passkey.credential_id == credential_id, Passkey.rp_id == rp_id,
        ).with_for_update())
        user = await db.get(User, key.user_id) if key else None
        if not user or not user.is_active or user.email == "demo@smartcard.ai":
            raise ValueError
        if base64url_to_bytes(payload.credential["response"]["userHandle"]) != user.id.bytes:
            raise ValueError
        verified = verify_authentication_response(
            credential=payload.credential, expected_challenge=challenge,
            expected_origin=origin, expected_rp_id=rp_id,
            credential_public_key=key.public_key, credential_current_sign_count=key.sign_count,
            require_user_verification=True,
        )
    except (WebAuthnException, ValueError, TypeError, KeyError):
        raise HTTPException(401, "Passkey sign-in failed.") from None
    key.sign_count = verified.new_sign_count
    user.last_login_at = datetime.now(timezone.utc)
    claims = {"sub": str(user.id), "email": user.email}
    return TokenResponse(access_token=create_access_token(claims), refresh_token=create_refresh_token(claims),
                         expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60)
