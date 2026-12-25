from datetime import timedelta

import jwt
import pytest
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient

from app.api.v1.endpoints.auth_methods import _sign_oauth_state, _verify_oauth_state
from app.core.config import settings
from app.core.security import (
    JWTError,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.main import app


def test_pyjwt_access_and_refresh_round_trip():
    access = create_access_token({"sub": "00000000-0000-0000-0000-000000000001"})
    decoded_access = decode_token(access)
    assert decoded_access["type"] == "access"
    assert decoded_access["sub"] == "00000000-0000-0000-0000-000000000001"
    assert "exp" in decoded_access

    refresh = create_refresh_token({"sub": "00000000-0000-0000-0000-000000000001"})
    decoded_refresh = decode_token(refresh)
    assert decoded_refresh["type"] == "refresh"
    assert "exp" in decoded_refresh


def test_decode_token_rejects_unsigned_alg_none():
    unsigned = jwt.encode(
        {"sub": "00000000-0000-0000-0000-000000000001", "type": "access", "exp": 9999999999},
        key=None,
        algorithm="none",
    )
    with pytest.raises(JWTError):
        decode_token(unsigned)


def test_decode_token_rejects_expired_and_missing_exp():
    expired = create_access_token(
        {"sub": "00000000-0000-0000-0000-000000000001"},
        expires_delta=timedelta(seconds=-10),
    )
    with pytest.raises(JWTError):
        decode_token(expired)

    no_exp = jwt.encode(
        {"sub": "00000000-0000-0000-0000-000000000001", "type": "access"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    with pytest.raises(JWTError):
        decode_token(no_exp)


def test_decode_token_rejects_wrong_signature():
    bad_sig = jwt.encode(
        {"sub": "00000000-0000-0000-0000-000000000001", "type": "access", "exp": 9999999999},
        "wrong-secret-key-not-matching-server",
        algorithm=settings.ALGORITHM,
    )
    with pytest.raises(JWTError):
        decode_token(bad_sig)


def test_oauth_state_round_trip_and_provider_mismatch():
    state = _sign_oauth_state("google", "https://smart-card-ai-omega.vercel.app/auth/callback", "verifier-123")
    redirect_uri, code_verifier = _verify_oauth_state(state, "google")
    assert redirect_uri == "https://smart-card-ai-omega.vercel.app/auth/callback"
    assert code_verifier == "verifier-123"

    with pytest.raises(HTTPException) as exc_info:
        _verify_oauth_state(state, "github")
    assert exc_info.value.status_code == 400


@pytest.mark.asyncio
async def test_malformed_uuid_sub_returns_401_not_500():
    bad_sub_access = create_access_token({"sub": "not-a-valid-uuid"})
    bad_sub_refresh = create_refresh_token({"sub": "not-a-valid-uuid"})
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res_me = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {bad_sub_access}"},
        )
        assert res_me.status_code == 401

        res_refresh = await client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": bad_sub_refresh},
        )
        assert res_refresh.status_code == 401
