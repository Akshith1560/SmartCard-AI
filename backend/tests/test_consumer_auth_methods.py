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
