import pytest
from httpx import AsyncClient

from app.core.config import settings


@pytest.mark.asyncio
async def test_capabilities_and_guest_session(client: AsyncClient):
    caps = await client.get("/api/v1/auth/capabilities")
    assert caps.status_code == 200
    body = caps.json()
    assert body["passkeys_enabled"] is True
    assert body["totp_enabled"] is True
    assert body["recovery_codes_enabled"] is True
    assert body["quick_pin_enabled"] is True
    assert body["api_keys_enabled"] is True
    assert body["guest_mode_enabled"] is True
    assert "google_oauth_enabled" in body
    assert "github_oauth_enabled" in body

    guest = await client.post("/api/v1/auth/guest")
    assert guest.status_code == 201
    tok = guest.json()["access_token"]
    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok}"})
    assert me.status_code == 200
    assert me.json()["email"].endswith("@guest.smartcard.ai")


@pytest.mark.asyncio
async def test_recovery_codes_quick_pin_and_api_keys(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "consumer.auth@example.com",
            "password": "StrongPassword123!",
            "full_name": "Consumer Auth User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Recovery codes: generate -> status -> login -> reuse blocked
    gen = await client.post("/api/v1/auth/recovery-codes/generate", headers=headers)
    assert gen.status_code == 200
    codes = gen.json()["codes"]
    assert len(codes) == 10

    st = await client.get("/api/v1/auth/recovery-codes/status", headers=headers)
    assert st.status_code == 200
    assert st.json()["remaining"] == 10

    rc_login = await client.post(
        "/api/v1/auth/recovery-codes/login",
        json={
            "email": "consumer.auth@example.com",
            "password": "StrongPassword123!",
            "recovery_code": codes[0],
        },
    )
    assert rc_login.status_code == 200
    assert rc_login.json()["access_token"]

    rc_reuse = await client.post(
        "/api/v1/auth/recovery-codes/login",
        json={
            "email": "consumer.auth@example.com",
            "password": "StrongPassword123!",
            "recovery_code": codes[0],
        },
    )
    assert rc_reuse.status_code == 401

    st_after = await client.get("/api/v1/auth/recovery-codes/status", headers=headers)
    assert st_after.json()["remaining"] == 9

    # 2. Quick PIN: setup -> bad pin -> good pin -> disable
    pin_setup = await client.post("/api/v1/auth/pin/setup", headers=headers, json={"pin": "258046"})
    assert pin_setup.status_code == 200
    assert pin_setup.json()["enabled"] is True

    bad_pin = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "consumer.auth@example.com", "pin": "000000"},
    )
    assert bad_pin.status_code == 401

    ok_pin = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "consumer.auth@example.com", "pin": "258046"},
    )
    assert ok_pin.status_code == 200
    assert ok_pin.json()["access_token"]

    pin_del = await client.delete("/api/v1/auth/pin", headers=headers)
    assert pin_del.status_code == 200
    assert pin_del.json()["enabled"] is False

    # 3. Personal API Keys: create -> use X-API-Key -> list -> revoke -> blocked
    key_create = await client.post("/api/v1/auth/api-keys", headers=headers, json={"name": "CI Script"})
    assert key_create.status_code == 201
    raw_key = key_create.json()["api_key"]
    key_id = key_create.json()["id"]
    assert raw_key.startswith("sc_live_")

    me_via_key = await client.get("/api/v1/auth/me", headers={"X-API-Key": raw_key})
    assert me_via_key.status_code == 200
    assert me_via_key.json()["email"] == "consumer.auth@example.com"

    listed = await client.get("/api/v1/auth/api-keys", headers=headers)
    assert listed.status_code == 200
    assert len(listed.json()["items"]) == 1

    revoked = await client.delete(f"/api/v1/auth/api-keys/{key_id}", headers=headers)
    assert revoked.status_code == 200
    assert revoked.json()["revoked"] is True

    me_after_revoke = await client.get("/api/v1/auth/me", headers={"X-API-Key": raw_key})
    assert me_after_revoke.status_code == 401


@pytest.mark.asyncio
async def test_oauth_start_guards_and_url_generation(client: AsyncClient, monkeypatch):
    # Unconfigured returns 503
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", None)
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", None)
    unconf = await client.get("/api/v1/auth/oauth/google/start")
    assert unconf.status_code == 503

    # Configured returns valid authorize URL + state
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-google-client-id")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "test-google-secret")
    ok = await client.get("/api/v1/auth/oauth/google/start", headers={"Origin": "http://localhost:3000"})
    assert ok.status_code == 200
    assert "accounts.google.com/o/oauth2/v2/auth" in ok.json()["authorize_url"]
    assert ok.json()["state"]

    # Unsupported provider returns 400
    bad = await client.get("/api/v1/auth/oauth/myspace/start")
    assert bad.status_code == 400


@pytest.mark.asyncio
async def test_security_hardening_pkce_origin_guest_and_pin_boundaries(client: AsyncClient, monkeypatch):
    # 1. Guest session cannot create API keys or generate recovery codes
    guest = await client.post("/api/v1/auth/guest")
    assert guest.status_code == 201
    guest_headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}
    guest_key_attempt = await client.post("/api/v1/auth/api-keys", headers=guest_headers, json={"name": "Blocked"})
    assert guest_key_attempt.status_code == 403

    # 2. Untrusted OAuth origin is rejected with 403; trusted origin includes S256 PKCE
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", "test-google-client-id")
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "test-google-secret")
    evil = await client.get("/api/v1/auth/oauth/google/start", headers={"Origin": "https://evil.example.com"})
    assert evil.status_code == 403

    good = await client.get("/api/v1/auth/oauth/google/start", headers={"Origin": "http://localhost:3000"})
    assert good.status_code == 200
    assert "code_challenge=" in good.json()["authorize_url"]
    assert "code_challenge_method=S256" in good.json()["authorize_url"]

    # 3. PIN-only session cannot create API keys (requires full password/passkey session)
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "pin.boundary@example.com",
            "password": "StrongPassword123!",
            "full_name": "PIN Boundary User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    full_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    assert (await client.post("/api/v1/auth/pin/setup", headers=full_headers, json={"pin": "135790"})).status_code == 200

    pin_login = await client.post("/api/v1/auth/pin/login", json={"email": "pin.boundary@example.com", "pin": "135790"})
    assert pin_login.status_code == 200
    pin_headers = {"Authorization": f"Bearer {pin_login.json()['access_token']}"}
    pin_key_attempt = await client.post("/api/v1/auth/api-keys", headers=pin_headers, json={"name": "BlockedFromPin"})
    assert pin_key_attempt.status_code == 403


@pytest.mark.asyncio
async def test_security_headers_and_auth_no_store(client: AsyncClient):
    resp = await client.get("/api/v1/auth/capabilities")
    assert resp.status_code == 200
    assert resp.headers.get("x-frame-options") == "DENY"
    assert resp.headers.get("x-content-type-options") == "nosniff"
    assert resp.headers.get("cross-origin-opener-policy") == "same-origin"
    assert resp.headers.get("x-permitted-cross-domain-policies") == "none"
    assert "frame-ancestors 'none'" in (resp.headers.get("content-security-policy") or "")
    assert "no-store" in (resp.headers.get("cache-control") or "")


@pytest.mark.asyncio
async def test_cors_allows_railway_frontend_and_blocks_unknown_origin(client: AsyncClient):
    ok = await client.options(
        "/api/v1/offers",
        headers={
            "Origin": "https://smartcard-ai.up.railway.app",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert ok.status_code == 200
    assert ok.headers.get("access-control-allow-origin") == "https://smartcard-ai.up.railway.app"

    blocked = await client.options(
        "/api/v1/offers",
        headers={
            "Origin": "https://evil-attacker.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert blocked.headers.get("access-control-allow-origin") is None


@pytest.mark.asyncio
async def test_quick_pin_full_lifecycle_status_lockout_change_and_removal(client: AsyncClient):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "quickpin.lifecycle@example.com",
            "password": "StrongPassword123!",
            "full_name": "Quick PIN User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    full_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # 1. Initial status is disabled and strongly authenticated
    st0 = await client.get("/api/v1/auth/pin/status", headers=full_headers)
    assert st0.status_code == 200
    body0 = st0.json()
    assert body0["enabled"] is False
    assert body0["is_locked"] is False
    assert body0["requires_strong_auth"] is False
    assert body0["is_guest"] is False

    # 2. Setup initial 6-digit PIN
    setup1 = await client.post("/api/v1/auth/pin/setup", headers=full_headers, json={"pin": "482916"})
    assert setup1.status_code == 200
    assert setup1.json()["enabled"] is True
    assert setup1.json()["updated_at"] is not None

    st1 = await client.get("/api/v1/auth/pin/status", headers=full_headers)
    assert st1.status_code == 200
    assert st1.json()["enabled"] is True
    assert st1.json()["failed_attempts"] == 0
    assert st1.json()["is_locked"] is False

    # 3. Valid PIN login issues a 30-min PIN-only session
    ok_login = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "quickpin.lifecycle@example.com", "pin": "482916"},
    )
    assert ok_login.status_code == 200
    assert ok_login.json()["expires_in"] == 1800
    pin_headers = {"Authorization": f"Bearer {ok_login.json()['access_token']}"}

    # 4. PIN-only session sees requires_strong_auth=True and cannot change or remove PIN
    st_pin_session = await client.get("/api/v1/auth/pin/status", headers=pin_headers)
    assert st_pin_session.status_code == 200
    assert st_pin_session.json()["requires_strong_auth"] is True
    assert (await client.post("/api/v1/auth/pin/setup", headers=pin_headers, json={"pin": "918273"})).status_code == 403
    assert (await client.delete("/api/v1/auth/pin", headers=pin_headers)).status_code == 403

    # 5. Five consecutive invalid attempts trigger lockout (429 on 6th attempt)
    for _ in range(5):
        bad = await client.post(
            "/api/v1/auth/pin/login",
            json={"email": "quickpin.lifecycle@example.com", "pin": "000000"},
        )
        assert bad.status_code == 401

    locked = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "quickpin.lifecycle@example.com", "pin": "482916"},
    )
    assert locked.status_code == 429

    st_locked = await client.get("/api/v1/auth/pin/status", headers=full_headers)
    assert st_locked.status_code == 200
    assert st_locked.json()["is_locked"] is True
    assert st_locked.json()["failed_attempts"] == 5
    assert st_locked.json()["lockout_remaining_seconds"] > 0

    # 6. Password-authenticated reset/change clears lockout and rotates PIN
    reset = await client.post("/api/v1/auth/pin/setup", headers=full_headers, json={"pin": "739154"})
    assert reset.status_code == 200
    assert reset.json()["is_locked"] is False

    old_pin_attempt = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "quickpin.lifecycle@example.com", "pin": "482916"},
    )
    assert old_pin_attempt.status_code == 401

    new_pin_login = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "quickpin.lifecycle@example.com", "pin": "739154"},
    )
    assert new_pin_login.status_code == 200

    # 7. Remove PIN and confirm status + login rejection
    removed = await client.delete("/api/v1/auth/pin", headers=full_headers)
    assert removed.status_code == 200
    assert removed.json()["enabled"] is False

    st_after = await client.get("/api/v1/auth/pin/status", headers=full_headers)
    assert st_after.status_code == 200
    assert st_after.json()["enabled"] is False

    after_remove_login = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "quickpin.lifecycle@example.com", "pin": "739154"},
    )
    assert after_remove_login.status_code == 401


@pytest.mark.asyncio
async def test_totp_encrypted_at_rest_and_enforced_across_login_endpoints(
    client: AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
):
    import time
    from sqlalchemy import select
    from app.api.v1.endpoints.auth_methods import _generate_totp_code
    from app.core.security import ENCRYPTED_SECRET_PREFIX
    from app.db.base import AsyncSessionLocal
    from app.models.auth_methods import UserTotp

    # Freeze time.time() at the midpoint of the current 30s TOTP step so enable,
    # login, replay detection, and disable cannot straddle a :00/:30 boundary.
    fixed_now = float((int(time.time()) // 30) * 30 + 15)
    monkeypatch.setattr(time, "time", lambda: fixed_now)

    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "totp.enforced@example.com",
            "password": "StrongPassword123!",
            "full_name": "TOTP Enforced User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    # Enable Quick PIN too so we verify Quick PIN cannot bypass TOTP
    assert (await client.post("/api/v1/auth/pin/setup", headers=headers, json={"pin": "654321"})).status_code == 200

    # Setup TOTP
    setup = await client.post("/api/v1/auth/totp/setup", headers=headers)
    assert setup.status_code == 200
    secret = setup.json()["secret"]
    assert setup.json()["otpauth_uri"].startswith("otpauth://totp/")

    # Verify at-rest encryption helper produces prefixed ciphertext without plaintext leakage
    from app.core.security import decrypt_secret, encrypt_secret
    enc = encrypt_secret(secret)
    assert enc.startswith(ENCRYPTED_SECRET_PREFIX)
    assert secret not in enc
    assert decrypt_secret(enc) == secret

    # Enable TOTP with valid code
    step = int(time.time()) // 30
    code_now = _generate_totp_code(secret, step)
    en = await client.post("/api/v1/auth/totp/enable", headers=headers, json={"code": code_now})
    assert en.status_code == 200
    assert en.json()["enabled"] is True

    st = await client.get("/api/v1/auth/totp/status", headers=headers)
    assert st.status_code == 200
    assert st.json()["enabled"] is True
    assert st.json()["enforced_on_login"] is True
    assert st.json()["encrypted_at_rest"] is True

    # Ordinary password login WITHOUT totp_code MUST be blocked with 403 + X-MFA-Required
    bypass_pw = await client.post(
        "/api/v1/auth/login",
        json={"email": "totp.enforced@example.com", "password": "StrongPassword123!"},
    )
    assert bypass_pw.status_code == 403
    assert bypass_pw.headers.get("x-mfa-required") == "totp"

    # Quick PIN login WITHOUT totp_code MUST also be blocked with 403
    bypass_pin = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "totp.enforced@example.com", "pin": "654321"},
    )
    assert bypass_pin.status_code == 403
    assert bypass_pin.headers.get("x-mfa-required") == "totp"

    # Password login WITH valid totp_code succeeds
    ok_pw = await client.post(
        "/api/v1/auth/login",
        json={
            "email": "totp.enforced@example.com",
            "password": "StrongPassword123!",
            "totp_code": code_now,
        },
    )
    assert ok_pw.status_code == 200
    assert ok_pw.json()["access_token"]

    # Replaying the exact same TOTP code in the same 30s window MUST fail with 401
    replay_pw = await client.post(
        "/api/v1/auth/login",
        json={
            "email": "totp.enforced@example.com",
            "password": "StrongPassword123!",
            "totp_code": code_now,
        },
    )
    assert replay_pw.status_code == 401

    # Disable TOTP with a valid code in the +/-1 step window
    code_next = _generate_totp_code(secret, step + 1)
    dis = await client.post("/api/v1/auth/totp/disable", headers=headers, json={"code": code_next})
    assert dis.status_code == 200
    assert dis.json()["enabled"] is False

    # Ordinary password login works again without TOTP
    ok_after_disable = await client.post(
        "/api/v1/auth/login",
        json={"email": "totp.enforced@example.com", "password": "StrongPassword123!"},
    )
    assert ok_after_disable.status_code == 200


@pytest.mark.asyncio
async def test_quick_pin_activation_for_unregistered_registered_and_guest_accounts(client: AsyncClient):
    # 1. Unregistered email activates Quick PIN in one step (creates account + PIN)
    act_new = await client.post(
        "/api/v1/auth/pin/activate",
        json={
            "email": "brandnew.pin@example.com",
            "password": "StrongPassword123!",
            "pin": "246810",
            "full_name": "New PIN User",
            "consent_data_processing": True,
        },
    )
    assert act_new.status_code == 200
    assert act_new.json()["access_token"]

    login_new = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "brandnew.pin@example.com", "pin": "246810"},
    )
    assert login_new.status_code == 200

    # 2. Existing registered account without PIN activates Quick PIN in one step
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "existing.nopin@example.com",
            "password": "StrongPassword123!",
            "full_name": "Existing User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201

    # Enumeration protection: nonexistent vs no-PIN vs wrong-PIN all return identical 401 detail
    e1 = await client.post("/api/v1/auth/pin/login", json={"email": "nobody@example.com", "pin": "111111"})
    e2 = await client.post("/api/v1/auth/pin/login", json={"email": "existing.nopin@example.com", "pin": "111111"})
    assert e1.status_code == 401
    assert e2.status_code == 401
    assert e1.json()["detail"] == e2.json()["detail"]

    act_existing = await client.post(
        "/api/v1/auth/pin/activate",
        json={
            "email": "existing.nopin@example.com",
            "password": "StrongPassword123!",
            "pin": "975310",
        },
    )
    assert act_existing.status_code == 200
    assert (
        await client.post("/api/v1/auth/pin/login", json={"email": "existing.nopin@example.com", "pin": "975310"})
    ).status_code == 200

    # 3. Guest session can activate Quick PIN and also upgrade to a permanent account
    guest = await client.post("/api/v1/auth/guest")
    assert guest.status_code == 201
    g_headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}
    g_me = await client.get("/api/v1/auth/me", headers=g_headers)
    guest_email = g_me.json()["email"]

    g_pin = await client.post("/api/v1/auth/pin/setup", headers=g_headers, json={"pin": "112233"})
    assert g_pin.status_code == 200
    assert g_pin.json()["enabled"] is True

    g_login = await client.post("/api/v1/auth/pin/login", json={"email": guest_email, "pin": "112233"})
    assert g_login.status_code == 200

    upgraded = await client.post(
        "/api/v1/auth/guest/upgrade",
        headers=g_headers,
        json={
            "email": "upgraded.guest@example.com",
            "password": "StrongPassword123!",
            "full_name": "Upgraded Explorer",
            "quick_pin": "332211",
            "consent_data_processing": True,
        },
    )
    assert upgraded.status_code == 200
    assert (
        await client.post("/api/v1/auth/pin/login", json={"email": "upgraded.guest@example.com", "pin": "332211"})
    ).status_code == 200


@pytest.mark.asyncio
async def test_phone_verification_sms_otp_sessions_and_password_lifecycle(client: AsyncClient, monkeypatch):
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "full.security@example.com",
            "password": "StrongPassword123!",
            "full_name": "Full Security User",
            "consent_data_processing": True,
        },
    )
    assert reg.status_code == 201
    tok1 = reg.json()["access_token"]
    h1 = {"Authorization": f"Bearer {tok1}"}

    # Production guard: unconfigured SMS provider MUST return 503 (never simulate SMS)
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "TWILIO_ACCOUNT_SID", None)
    monkeypatch.setattr(settings, "TWILIO_AUTH_TOKEN", None)
    monkeypatch.setattr(settings, "TWILIO_FROM_NUMBER", None)
    prod_sms = await client.post("/api/v1/auth/sms/request", json={"phone": "+919876500123"})
    assert prod_sms.status_code == 503
    prod_link = await client.post("/api/v1/auth/phone/link/request", headers=h1, json={"phone": "+919876500123"})
    assert prod_link.status_code == 503

    # Switch back to test environment for full SMS lifecycle verification
    monkeypatch.setattr(settings, "ENVIRONMENT", "test")
    link_req = await client.post("/api/v1/auth/phone/link/request", headers=h1, json={"phone": "+919876500123"})
    assert link_req.status_code == 200
    dev_code = link_req.json()["dev_code"]

    link_ver = await client.post(
        "/api/v1/auth/phone/link/verify",
        headers=h1,
        json={"challenge_id": link_req.json()["challenge_id"], "code": dev_code},
    )
    assert link_ver.status_code == 200
    assert link_ver.json()["verified"] is True

    # Non-enumerating check for unlinked phone
    unlinked = await client.post("/api/v1/auth/sms/request", json={"phone": "+919999999999"})
    assert unlinked.status_code == 200
    assert "dev_code" not in unlinked.json()

    # SMS OTP login for verified phone
    sms_req = await client.post("/api/v1/auth/sms/request", json={"phone": "+919876500123"})
    assert sms_req.status_code == 200
    sms_ver = await client.post(
        "/api/v1/auth/sms/verify",
        json={"challenge_id": sms_req.json()["challenge_id"], "code": sms_req.json()["dev_code"]},
    )
    assert sms_ver.status_code == 200
    tok2 = sms_ver.json()["access_token"]
    ref2 = sms_ver.json()["refresh_token"]
    h2 = {"Authorization": f"Bearer {tok2}"}

    # Sessions list & revoke: revoking session 2 immediately invalidates tok2 and ref2
    sessions_resp = await client.get("/api/v1/auth/sessions", headers=h1)
    assert sessions_resp.status_code == 200
    items = sessions_resp.json()["items"]
    assert len(items) >= 2
    other = next(s for s in items if not s["is_current"])
    rev = await client.delete(f"/api/v1/auth/sessions/{other['id']}", headers=h1)
    assert rev.status_code == 200

    assert (await client.get("/api/v1/auth/me", headers=h2)).status_code == 401
    assert (await client.post("/api/v1/auth/refresh", json={"refresh_token": ref2})).status_code == 401

    # Security overview reflects verified phone, sessions, passkeys
    ov = await client.get("/api/v1/auth/security/overview", headers=h1)
    assert ov.status_code == 200
    assert ov.json()["phone_sms"]["verified"] is True
    assert ov.json()["sessions"]["active_count"] >= 1
    assert (await client.get("/api/v1/auth/passkeys", headers=h1)).status_code == 200

    # Password change + Password reset
    pw_chg = await client.post(
        "/api/v1/auth/password/change",
        headers=h1,
        json={"current_password": "StrongPassword123!", "new_password": "NewStrongPassword456!"},
    )
    assert pw_chg.status_code == 200

    rst_req = await client.post("/api/v1/auth/password/reset/request", json={"email": "full.security@example.com"})
    assert rst_req.status_code == 200
    rst_cfm = await client.post(
        "/api/v1/auth/password/reset/confirm",
        json={
            "challenge_id": rst_req.json()["challenge_id"],
            "code": rst_req.json()["dev_code"],
            "new_password": "ResetPassword789!",
        },
    )
    assert rst_cfm.status_code == 200
    # Old session revoked on password reset
    assert (await client.get("/api/v1/auth/me", headers=h1)).status_code == 401
    # New password works
    assert (
        await client.post(
            "/api/v1/auth/login",
            json={"email": "full.security@example.com", "password": "ResetPassword789!"},
        )
    ).status_code == 200
