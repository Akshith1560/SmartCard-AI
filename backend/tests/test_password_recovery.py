"""Recovery tests use a synthetic mail sink; no network calls or production accounts."""
import re
import time
from urllib.parse import unquote

import pytest
from sqlalchemy import select

from app.api.v1.endpoints import password_recovery
from app.models.auth_methods import AuthChallenge, UserQuickPin
from app.models.users import User

EMAIL = "reset.fixture@example.com"
OLD = "OriginalTestPass123!"
NEW = "ReplacementTestPass456!"


@pytest.fixture
def mail_sink(monkeypatch):
    sent = []
    async def send(to_email, subject, html_body):
        sent.append((to_email, subject, html_body))
        return True
    monkeypatch.setattr(password_recovery, "_send_auth_email", send)
    monkeypatch.setattr(password_recovery.settings, "RESEND_API_KEY", "synthetic-test-only")
    monkeypatch.setattr(password_recovery.settings, "FRONTEND_URL", "https://smartcard.ai")
    monkeypatch.setattr(password_recovery.settings, "ALLOWED_ORIGINS", ["https://smartcard.ai"])
    return sent


async def register(client):
    r = await client.post("/api/v1/auth/register", json={
        "email": EMAIL, "password": OLD, "full_name": "Recovery Fixture", "consent_data_processing": True,
    })
    assert r.status_code == 201
    return r.json()


async def request_token(client, sink):
    r = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
    assert r.status_code == 202
    assert set(r.json()) == {"message"}
    assert sink and sink[-1][0] == EMAIL
    token = unquote(re.search(r"#reset_token=([^\"]+)", sink[-1][2]).group(1))
    assert token not in r.text
    return token


@pytest.mark.asyncio
async def test_password_reset_preserves_account_and_revokes_jwts(client, db_session, mail_sink):
    original = await register(client)
    headers = {"Authorization": "Bearer " + original["access_token"]}
    pin = await client.post("/api/v1/auth/pin/setup", json={"pin": "827194"}, headers=headers)
    assert pin.status_code == 200
    token = await request_token(client, mail_sink)
    row = (await db_session.execute(select(AuthChallenge).where(AuthChallenge.method == "password_reset"))).scalar_one()
    assert row.token_hash != token
    assert row.token_hash == password_recovery._digest(token)
    reset = await client.post("/api/v1/auth/password-reset/confirm", json={"token": token, "password": NEW})
    assert reset.status_code == 200
    replay = await client.post("/api/v1/auth/password-reset/confirm", json={"token": token, "password": NEW})
    assert replay.status_code == 400
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 401
    assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": original["refresh_token"]})).status_code == 401
    assert (await client.post("/api/v1/auth/login", json={"email": EMAIL, "password": OLD})).status_code == 401
    login = await client.post("/api/v1/auth/login", json={"email": EMAIL, "password": NEW})
    assert login.status_code == 200
    assert (await client.get("/api/v1/auth/me", headers={"Authorization": "Bearer " + login.json()["access_token"]})).status_code == 200
    assert (await client.post("/api/v1/auth/pin/login", json={"email": EMAIL, "pin": "827194"})).status_code == 200
    user = (await db_session.execute(select(User).where(User.email == EMAIL))).scalar_one()
    assert user.session_version == 1
    assert user.full_name == "Recovery Fixture"
    assert (await db_session.execute(select(UserQuickPin).where(UserQuickPin.user_id == user.id))).scalar_one()


@pytest.mark.asyncio
async def test_generic_response_and_cooldown(client, mail_sink):
    await register(client)
    known = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
    unknown = await client.post("/api/v1/auth/password-reset/request", json={"email": "missing@example.com"})
    repeated = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
    assert known.status_code == unknown.status_code == repeated.status_code == 202
    assert known.json() == unknown.json() == repeated.json()
    assert len(mail_sink) == 1


@pytest.mark.asyncio
async def test_invalid_expired_and_weak_tokens(client, db_session, mail_sink):
    await register(client)
    token = await request_token(client, mail_sink)
    invalid = await client.post("/api/v1/auth/password-reset/confirm", json={"token": "X" * 43, "password": NEW})
    assert invalid.status_code == 400
    weak = await client.post("/api/v1/auth/password-reset/confirm", json={"token": token, "password": "short"})
    assert weak.status_code == 422
    assert token not in weak.text
    too_long = await client.post("/api/v1/auth/password-reset/confirm", json={"token": token, "password": "é" * 40})
    assert too_long.status_code == 422
    row = (await db_session.execute(select(AuthChallenge).where(AuthChallenge.method == "password_reset"))).scalar_one()
    row.expires_at = int(time.time()) - 1
    await db_session.commit()
    expired = await client.post("/api/v1/auth/password-reset/confirm", json={"token": token, "password": NEW})
    assert expired.status_code == 400
    assert (await client.post("/api/v1/auth/login", json={"email": EMAIL, "password": OLD})).status_code == 200


@pytest.mark.asyncio
async def test_mail_not_configured_and_untrusted_redirect(client, monkeypatch, mail_sink):
    monkeypatch.setattr(password_recovery.settings, "RESEND_API_KEY", None)
    r = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
    assert r.status_code == 503
    monkeypatch.setattr(password_recovery.settings, "RESEND_API_KEY", "synthetic-test-only")
    monkeypatch.setattr(password_recovery.settings, "FRONTEND_URL", "https://untrusted.example")
    r = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
    assert r.status_code == 503
    assert not mail_sink


@pytest.mark.asyncio
async def test_expired_challenges_still_count_toward_hourly_limit(client, db_session, mail_sink, monkeypatch):
    await register(client)
    start = int(time.time())
    for offset in (0, 61, 122):
        monkeypatch.setattr(password_recovery.time, "time", lambda offset=offset: start + offset)
        r = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
        assert r.status_code == 202
    assert len(mail_sink) == 3
    monkeypatch.setattr(password_recovery.time, "time", lambda: start + 1000)
    # An unrelated sign-in challenge must not remove the expired reset throttle history.
    await client.post("/api/v1/auth/otp/request", json={"email": "unknown@example.com"})
    r = await client.post("/api/v1/auth/password-reset/request", json={"email": EMAIL})
    assert r.status_code == 202
    assert len(mail_sink) == 3
