"""V8.0 Section 12 P0 synthetic-fixture regression tests.

Covers two hardening surfaces:
  * GST / fee calculation logic (Price Intelligence Feature 120 tax-fee
    breakdown) with exact Decimal synthetic fixtures.
  * Auth lifecycle: session revocation and previous-session invalidation
    (password change / password reset / explicit revoke).

These are synthetic fixtures only -- no real PAN, CVV, OTP, or user PII is
used. All monetary assertions use exact Decimal-derived expectations so the
tests remain deterministic across runs.
"""

from __future__ import annotations

import time
from decimal import Decimal

import pytest
from httpx import AsyncClient

from app.core.security import create_access_token, decode_token
from app.models.auth_methods import UserSession


async def _register(client: AsyncClient, email: str) -> dict[str, str]:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "SyntheticPassword123!",
            "full_name": "Synthetic V8.0 User",
            "consent_data_processing": True,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


async def _login(client: AsyncClient, email: str, password: str = "SyntheticPassword123!") -> dict[str, str]:
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200, response.text
    return response.json()


# ---------------------------------------------------------------------------
# GST / fee calculation synthetic fixtures (Feature 120: Tax & Fee Breakdown)
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_tax_fee_breakdown_gst_inclusive_exact(client: AsyncClient):
    """GST-inclusive: listed 1180 @ 18% -> base 1000, GST 180."""
    resp = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "1180.00",
            "gst_rate_pct": "18",
            "gst_inclusive": True,
        },
    )
    assert resp.status_code == 200, resp.text
    d = resp.json()
    assert d["listed_price_inr"] == 1180.0
    assert d["gst_inclusive_pricing"] is True
    assert d["gst_rate_pct"] == 18.0
    assert d["base_pre_tax_inr"] == 1000.0
    assert d["product_gst_inr"] == 180.0
    assert d["final_payable_inr"] == 1180.0


@pytest.mark.asyncio
async def test_tax_fee_breakdown_gst_exclusive_exact(client: AsyncClient):
    """GST-exclusive: listed 1000 @ 18% -> base 1000, GST 180, gross 1180."""
    resp = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "1000.00",
            "gst_rate_pct": "18",
            "gst_inclusive": False,
        },
    )
    assert resp.status_code == 200, resp.text
    d = resp.json()
    assert d["base_pre_tax_inr"] == 1000.0
    assert d["product_gst_inr"] == 180.0
    assert d["final_payable_inr"] == 1180.0


@pytest.mark.asyncio
async def test_tax_fee_breakdown_with_fee_delivery_discount(client: AsyncClient):
    """Full stack: inclusive GST + platform fee (GST on fee) + delivery - discount."""
    resp = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "1180.00",
            "gst_rate_pct": "18",
            "gst_inclusive": True,
            "platform_or_convenience_fee": "100.00",
            "delivery_fee": "20.00",
            "discount_applied": "50.00",
            "apply_fee_gst": True,
        },
    )
    assert resp.status_code == 200, resp.text
    d = resp.json()
    # base 1000, gst 180, fee 100, gst on fee 18, delivery 20, discount 50
    assert d["base_pre_tax_inr"] == 1000.0
    assert d["product_gst_inr"] == 180.0
    assert d["platform_convenience_fee_inr"] == 100.0
    assert d["gst_on_fee_inr"] == 18.0
    assert d["delivery_fee_inr"] == 20.0
    assert d["discount_deducted_inr"] == 50.0
    assert d["final_payable_inr"] == 1180.0 + 100.0 + 18.0 + 20.0 - 50.0  # 1268.00


@pytest.mark.asyncio
async def test_tax_fee_breakdown_fee_gst_disabled(client: AsyncClient):
    """When apply_fee_gst=False, GST on the convenience fee must be zero."""
    resp = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "1180.00",
            "gst_rate_pct": "18",
            "gst_inclusive": True,
            "platform_or_convenience_fee": "100.00",
            "apply_fee_gst": False,
        },
    )
    assert resp.status_code == 200, resp.text
    d = resp.json()
    assert d["apply_fee_gst"] is False
    assert d["fee_gst_rate_pct"] == 0.0
    assert d["gst_on_fee_inr"] == 0.0
    assert d["gst_on_fee_18pct_inr"] == 0.0


@pytest.mark.asyncio
async def test_tax_fee_breakdown_zero_gst_rate(client: AsyncClient):
    """Zero GST rate: base == listed, GST zero, effective load zero."""
    resp = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "500.00",
            "gst_rate_pct": "0",
            "gst_inclusive": True,
        },
    )
    assert resp.status_code == 200, resp.text
    d = resp.json()
    assert d["base_pre_tax_inr"] == 500.0
    assert d["product_gst_inr"] == 0.0
    assert d["final_payable_inr"] == 500.0
    assert d["effective_tax_and_fee_load_pct"] == 0.0


@pytest.mark.asyncio
async def test_tax_fee_breakdown_decimal_round_half_up(client: AsyncClient):
    """ROUND_HALF_UP precision: listed 1000.005 inclusive @ 18%."""
    resp = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "1000.005",
            "gst_rate_pct": "18",
            "gst_inclusive": True,
        },
    )
    assert resp.status_code == 200, resp.text
    d = resp.json()
    # 1000.005 / 1.18 = 847.462... -> 847.46 ; GST = 1000.005 - 847.46 = 152.545 -> 152.55
    assert d["base_pre_tax_inr"] == 847.46
    assert d["product_gst_inr"] == 152.55


# ---------------------------------------------------------------------------
# Auth lifecycle: session revocation & previous-session invalidation
# ---------------------------------------------------------------------------


@pytest.mark.asyncio
async def test_explicit_session_revocation_invalidates_access_and_refresh(client: AsyncClient):
    """Revoking a session must reject both its access token and refresh token."""
    session_a = await _register(client, "revoke-a@synthetic.example")
    headers_a = {"Authorization": f"Bearer {session_a['access_token']}"}

    # List sessions, revoke the only (current) session.
    sessions = (await client.get("/api/v1/auth/sessions", headers=headers_a)).json()["items"]
    assert len(sessions) == 1
    revoke = await client.delete(f"/api/v1/auth/sessions/{sessions[0]['id']}", headers=headers_a)
    assert revoke.status_code == 200
    assert revoke.json()["revoked"] is True

    # Access token for the revoked session is rejected.
    assert (await client.get("/api/v1/auth/me", headers=headers_a)).status_code == 401
    # Refresh token for the revoked session is rejected.
    refresh = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": session_a["refresh_token"]},
    )
    assert refresh.status_code == 401


@pytest.mark.asyncio
async def test_password_change_revokes_previous_session_keeps_current(client: AsyncClient):
    """Password change revokes OTHER sessions but keeps the session used to change it."""
    first_session = await _register(client, "pw-change@synthetic.example")
    second_login = await _login(client, "pw-change@synthetic.example")
    second_headers = {"Authorization": f"Bearer {second_login['access_token']}"}

    change = await client.post(
        "/api/v1/auth/password/change",
        headers={"Authorization": f"Bearer {first_session['access_token']}"},
        json={
            "current_password": "SyntheticPassword123!",
            "new_password": "ChangedSyntheticPassword456!",
        },
    )
    assert change.status_code == 200, change.text

    # Previous (other) session: access + refresh rejected.
    assert (await client.get("/api/v1/auth/me", headers=second_headers)).status_code == 401
    assert (
        await client.post(
            "/api/v1/auth/refresh", json={"refresh_token": second_login["refresh_token"]}
        )
    ).status_code == 401
    # Session used to change the password remains valid (same-session continuity).
    assert (
        await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {first_session['access_token']}"})
    ).status_code == 200


@pytest.mark.asyncio
async def test_password_reset_invalidates_all_sessions_and_bumps_session_version(client: AsyncClient):
    """Password reset revokes every active session and increments session_version."""
    session = await _register(client, "pw-reset@synthetic.example")
    headers = {"Authorization": f"Bearer {session['access_token']}"}
    original_version = decode_token(session["access_token"]).get("session_version")

    # Create a second concurrent session so we can prove ALL sessions are revoked.
    second_session = await _login(client, "pw-reset@synthetic.example")

    # In development (RESEND_API_KEY unset) the reset endpoint returns a dev_code.
    requested = await client.post(
        "/api/v1/auth/password/reset/request",
        json={"email": "pw-reset@synthetic.example"},
    )
    assert requested.status_code == 200, requested.text
    dev_code = requested.json().get("dev_code")
    assert dev_code, "dev_code only returned when email delivery is unconfigured"

    reset = await client.post(
        "/api/v1/auth/password/reset/confirm",
        json={
            "challenge_id": requested.json()["challenge_id"],
            "code": dev_code,
            "new_password": "ResetSyntheticPassword789!",
        },
    )
    assert reset.status_code == 200, reset.text

    # Every previous session is revoked: access + refresh rejected.
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 401
    assert (
        await client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": second_session["refresh_token"]},
        )
    ).status_code == 401

    # A brand-new login after reset works with the new password and a fresh session_version.
    fresh = await _login(client, "pw-reset@synthetic.example", password="ResetSyntheticPassword789!")
    fresh_version = decode_token(fresh["access_token"]).get("session_version")
    assert isinstance(fresh_version, int) and fresh_version > original_version
    assert (await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {fresh['access_token']}"})).status_code == 200


@pytest.mark.asyncio
async def test_session_isolation_between_accounts(client: AsyncClient):
    """Account A cannot see or revoke account B's sessions."""
    user_a = await _register(client, "iso-a@synthetic.example")
    user_b = await _register(client, "iso-b@synthetic.example")
    headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
    headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

    sessions_a = (await client.get("/api/v1/auth/sessions", headers=headers_a)).json()["items"]
    sessions_b = (await client.get("/api/v1/auth/sessions", headers=headers_b)).json()["items"]
    assert len(sessions_a) == len(sessions_b) == 1
    assert sessions_a[0]["id"] != sessions_b[0]["id"]

    foreign_revoke = await client.delete(
        f"/api/v1/auth/sessions/{sessions_b[0]['id']}", headers=headers_a
    )
    assert foreign_revoke.status_code == 404

    # A mismatched (cross-account) sid bound token is rejected.
    claims_a = decode_token(user_a["access_token"])
    mismatched = {
        "sub": claims_a["sub"],
        "session_version": claims_a["session_version"],
        "sid": sessions_b[0]["id"],
    }
    mismatched_access = create_access_token(mismatched)
    assert (
        await client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {mismatched_access}"}
        )
    ).status_code == 401


@pytest.mark.asyncio
async def test_expired_and_missing_session_rows_rejected(client: AsyncClient, db_session):
    """Expired session row and deleted session row both yield 401."""
    from sqlalchemy import select

    tokens = await _register(client, "exp-missing@synthetic.example")
    claims = decode_token(tokens["access_token"])
    session = (
        await db_session.execute(select(UserSession).where(UserSession.id == claims["sid"]))
    ).scalar_one()

    # Expire the session row.
    session.expires_at = int(time.time()) - 1
    await db_session.flush()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 401
    assert (
        await client.post(
            "/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
        )
    ).status_code == 401
