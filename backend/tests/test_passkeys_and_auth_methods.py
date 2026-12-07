import time

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.api.v1.endpoints.auth_methods import _generate_totp_code
from app.core.config import settings
from app.models.notifications import Notification


@pytest.mark.asyncio
async def test_passkey_options_and_origin_guard(client: AsyncClient, db_session):
    # Unauthenticated register/options must fail
    unauth = await client.post("/api/v1/auth/passkeys/register/options", json={"password": "Password123!"})
    assert unauth.status_code == 401

    # Register a user
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "passkey.user@example.com",
            "password": "Password123!",
            "full_name": "Passkey User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}", "Origin": "http://localhost:3000"}

    # Disallowed origin must be rejected
    bad_origin = await client.post(
        "/api/v1/auth/passkeys/login/options",
        headers={"Origin": "https://evil.example.com"},
    )
    assert bad_origin.status_code == 403

    # Login options succeeds with allowed origin
    login_opts = await client.post(
        "/api/v1/auth/passkeys/login/options",
        headers={"Origin": "http://localhost:3000"},
    )
    assert login_opts.status_code == 200
    body = login_opts.json()
    assert body["challenge_id"]
    assert body["options"]["rpId"] == "localhost"
    assert body["options"]["challenge"]

    # Register options with wrong password fails
    bad_pw = await client.post(
        "/api/v1/auth/passkeys/register/options",
        headers=headers,
        json={"password": "WrongPassword1!"},
    )
    assert bad_pw.status_code == 401

    # Register options with right password succeeds
    reg_opts = await client.post(
        "/api/v1/auth/passkeys/register/options",
        headers=headers,
        json={"password": "Password123!"},
    )
    assert reg_opts.status_code == 200
    assert reg_opts.json()["options"]["rp"]["id"] == "localhost"

    # Invalid challenge on login/verify fails cleanly
    bad_verify = await client.post(
        "/api/v1/auth/passkeys/login/verify",
        json={"challenge_id": "nonexistent", "credential": {"id": "abc", "rawId": "abc"}},
    )
    assert bad_verify.status_code == 400


@pytest.mark.asyncio
async def test_otp_magic_link_totp_and_signin_notifications(client: AsyncClient, db_session):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "methods.user@example.com",
            "password": "Password123!",
            "full_name": "Methods User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Email OTP
    otp_req = await client.post("/api/v1/auth/otp/request", json={"email": "methods.user@example.com"})
    assert otp_req.status_code == 200
    cid = otp_req.json()["challenge_id"]
    dev_code = otp_req.json()["dev_code"]

    wrong_otp = await client.post("/api/v1/auth/otp/verify", json={"challenge_id": cid, "code": "000000"})
    assert wrong_otp.status_code in (401,)

    ok_otp = await client.post("/api/v1/auth/otp/verify", json={"challenge_id": cid, "code": dev_code})
    assert ok_otp.status_code == 200
    assert ok_otp.json()["access_token"]

    # Reuse must fail
    reuse_otp = await client.post("/api/v1/auth/otp/verify", json={"challenge_id": cid, "code": dev_code})
    assert reuse_otp.status_code == 400

    # 2. Magic Link
    ml_req = await client.post("/api/v1/auth/magic-link/request", json={"email": "methods.user@example.com"})
    assert ml_req.status_code == 200
    dev_token = ml_req.json()["dev_token"]

    ml_ok = await client.post("/api/v1/auth/magic-link/verify", json={"token": dev_token})
    assert ml_ok.status_code == 200
    assert ml_ok.json()["access_token"]

    ml_reuse = await client.post("/api/v1/auth/magic-link/verify", json={"token": dev_token})
    assert ml_reuse.status_code == 400

    # 3. TOTP setup -> enable -> login -> disable
    setup = await client.post("/api/v1/auth/totp/setup", headers=headers)
    assert setup.status_code == 200
    secret_b32 = setup.json()["secret"]
    assert "otpauth://totp/" in setup.json()["otpauth_uri"]

    code = _generate_totp_code(secret_b32, int(time.time()) // 30)
    en = await client.post("/api/v1/auth/totp/enable", headers=headers, json={"code": code})
    assert en.status_code == 200
    assert en.json()["enabled"] is True

    totp_login = await client.post(
        "/api/v1/auth/totp/login",
        json={"email": "methods.user@example.com", "password": "Password123!", "code": code},
    )
    assert totp_login.status_code == 200
    assert totp_login.json()["access_token"]

    dis = await client.post("/api/v1/auth/totp/disable", headers=headers, json={"code": code})
    assert dis.status_code == 200
    assert dis.json()["enabled"] is False

    # 4. Sign-in notifications emitted
    notifs = (await db_session.execute(select(Notification))).scalars().all()
    titles = [n.title for n in notifs]
    assert any("Email One-Time Code" in t for t in titles)
    assert any("Magic Sign-In Link" in t for t in titles)
    assert any("Authenticator App (TOTP)" in t for t in titles)


@pytest.mark.asyncio
async def test_production_filters_demo_offers(client: AsyncClient, monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    resp = await client.get("/api/v1/offers?limit=100")
    assert resp.status_code == 200
    assert not any(item["title"].startswith("[Demo]") for item in resp.json()["items"])


@pytest.mark.asyncio
async def test_auth_capabilities_flag(client: AsyncClient, monkeypatch):
    # Non-production enables email auth even without RESEND_API_KEY
    dev_resp = await client.get("/api/v1/auth/capabilities")
    assert dev_resp.status_code == 200
    assert dev_resp.json()["email_auth_enabled"] is True

    # Production without RESEND_API_KEY disables email auth
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "RESEND_API_KEY", None)
    prod_off = await client.get("/api/v1/auth/capabilities")
    assert prod_off.status_code == 200
    assert prod_off.json()["email_auth_enabled"] is False

    # Production with RESEND_API_KEY enables email auth
    monkeypatch.setattr(settings, "RESEND_API_KEY", "re_test_123")
    prod_on = await client.get("/api/v1/auth/capabilities")
    assert prod_on.status_code == 200
    assert prod_on.json()["email_auth_enabled"] is True


@pytest.mark.asyncio
async def test_k06_seed_guard_and_credential_rotation(client: AsyncClient, db_session, monkeypatch):
    from app.core.security import get_password_hash
    from app.db.seed import run_seed, seed_if_empty
    from app.models.users import User

    # Ensure seeded emails exist in test DB, then rotate/disable via migration helper
    seeded_specs = [
        ("demo@smartcard.ai", "SmartCard@2024"),
        ("admin@smartcard.ai", "Admin@SmartCard2024"),
        ("upi.student@smartcard.ai", "Student@UPI2024"),
    ]
    for email, pw in seeded_specs:
        existing = (await db_session.execute(select(User).where(User.email == email))).scalar_one_or_none()
        if not existing:
            db_session.add(
                User(
                    email=email,
                    hashed_password=get_password_hash(pw),
                    full_name=email.split("@")[0],
                    is_active=True,
                    is_verified=True,
                )
            )
    await db_session.flush()

    # Rotate & disable all 3 seeded accounts
    import importlib.util
    from pathlib import Path
    mig_path = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "d7a4c2e8f103_disable_seeded_credentials_in_prod.py"
    spec = importlib.util.spec_from_file_location("k06_mig", mig_path)
    assert spec and spec.loader
    mig = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mig)
    await db_session.run_sync(lambda sync_sess: mig.disable_seeded_accounts_in_connection(sync_sess.connection()))
    await db_session.flush()

    for email, pw in seeded_specs:
        resp = await client.post("/api/v1/auth/login", json={"email": email, "password": pw})
        assert resp.status_code in (401, 403)

    # Seed guard in production refuses to recreate/re-enable
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    await seed_if_empty(db_session)
    with pytest.raises(RuntimeError, match="forbidden in production"):
        await run_seed(db_session)
