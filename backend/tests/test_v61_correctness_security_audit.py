"""Synthetic regressions for V6.1 checkout calculations and account security."""
from __future__ import annotations

import time
from decimal import Decimal

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_access_token, create_refresh_token, decode_token
from app.models.auth_methods import UserSession
from app.models.merchants import Merchant
from app.services.recommendation.engine import RecommendationEngine


async def _register(client: AsyncClient, email: str) -> dict[str, str]:
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "SyntheticPassword123!",
            "full_name": "Synthetic Audit User",
            "consent_data_processing": True,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.asyncio
@pytest.mark.parametrize("session_state", ["expired", "missing"])
async def test_access_and_refresh_tokens_reject_expired_or_missing_session_rows(
    client: AsyncClient, db_session: AsyncSession, session_state: str
):
    tokens = await _register(client, f"session-{session_state}@synthetic.example")
    claims = decode_token(tokens["access_token"])
    session = (
        await db_session.execute(select(UserSession).where(UserSession.id == claims["sid"]))
    ).scalar_one()

    if session_state == "expired":
        session.expires_at = int(time.time()) - 1
    else:
        await db_session.delete(session)
    await db_session.flush()

    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    assert (await client.get("/api/v1/auth/me", headers=headers)).status_code == 401
    refresh = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert refresh.status_code == 401


@pytest.mark.asyncio
async def test_sessions_are_isolated_between_accounts(client: AsyncClient):
    user_a = await _register(client, "isolation-a@synthetic.example")
    user_b = await _register(client, "isolation-b@synthetic.example")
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

    # Even a correctly signed synthetic token cannot bind one account to another account's sid.
    claims_a = decode_token(user_a["access_token"])
    mismatched_claims = {
        "sub": claims_a["sub"],
        "session_version": claims_a["session_version"],
        "sid": sessions_b[0]["id"],
    }
    mismatched_access = create_access_token(mismatched_claims)
    mismatched_refresh = create_refresh_token(mismatched_claims)
    assert (
        await client.get(
            "/api/v1/auth/me", headers={"Authorization": f"Bearer {mismatched_access}"}
        )
    ).status_code == 401
    assert (
        await client.post(
            "/api/v1/auth/refresh", json={"refresh_token": mismatched_refresh}
        )
    ).status_code == 401
    assert (await client.get("/api/v1/auth/me", headers=headers_b)).status_code == 200
    assert (await client.get("/api/v1/auth/me", headers=headers_a)).status_code == 200


@pytest.mark.asyncio
async def test_pin_only_session_cannot_revoke_another_device(client: AsyncClient):
    tokens = await _register(client, "security-guard@synthetic.example")
    full_auth = {"Authorization": f"Bearer {tokens['access_token']}"}
    setup_pin = await client.post(
        "/api/v1/auth/pin/setup", headers=full_auth, json={"pin": "482916"}
    )
    assert setup_pin.status_code == 200

    pin_login = await client.post(
        "/api/v1/auth/pin/login",
        json={"email": "security-guard@synthetic.example", "pin": "482916"},
    )
    assert pin_login.status_code == 200
    pin_auth = {"Authorization": f"Bearer {pin_login.json()['access_token']}"}
    active = (await client.get("/api/v1/auth/sessions", headers=pin_auth)).json()["items"]
    previous = next(session for session in active if not session["is_current"])

    denied = await client.delete(
        f"/api/v1/auth/sessions/{previous['id']}", headers=pin_auth
    )
    assert denied.status_code == 403
    revoked = await client.delete(
        f"/api/v1/auth/sessions/{previous['id']}", headers=full_auth
    )
    assert revoked.status_code == 200


@pytest.mark.asyncio
async def test_password_change_invalidates_previous_session_access_and_refresh(client: AsyncClient):
    first_session = await _register(client, "password-change@synthetic.example")
    second_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "password-change@synthetic.example", "password": "SyntheticPassword123!"},
    )
    assert second_login.status_code == 200
    second_session = second_login.json()

    change = await client.post(
        "/api/v1/auth/password/change",
        headers={"Authorization": f"Bearer {first_session['access_token']}"},
        json={
            "current_password": "SyntheticPassword123!",
            "new_password": "ChangedSyntheticPassword456!",
        },
    )
    assert change.status_code == 200

    old_headers = {"Authorization": f"Bearer {second_session['access_token']}"}
    assert (await client.get("/api/v1/auth/me", headers=old_headers)).status_code == 401
    assert (
        await client.post(
            "/api/v1/auth/refresh", json={"refresh_token": second_session["refresh_token"]}
        )
    ).status_code == 401
    assert (
        await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {first_session['access_token']}"},
        )
    ).status_code == 200


@pytest.mark.asyncio
async def test_tax_fee_breakdown_is_exact_for_inclusive_and_exclusive_gst(client: AsyncClient):
    inclusive = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "1180.00",
            "gst_rate_pct": "18",
            "gst_inclusive": True,
            "platform_or_convenience_fee": "100.00",
            "delivery_fee": "20.00",
            "discount_applied": "50.00",
        },
    )
    assert inclusive.status_code == 200
    inc = inclusive.json()
    assert inc["base_pre_tax_inr"] == 1000.0
    assert inc["product_gst_inr"] == 180.0
    assert inc["gst_on_fee_inr"] == 18.0
    assert inc["delivery_fee_inr"] == 20.0
    assert inc["discount_deducted_inr"] == 50.0
    assert inc["final_payable_inr"] == 1268.0

    exclusive = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": "100.00",
            "gst_rate_pct": "18",
            "gst_inclusive": False,
            "platform_or_convenience_fee": "10.00",
            "delivery_fee": "5.00",
            "discount_applied": "2.00",
        },
    )
    assert exclusive.status_code == 200
    exc = exclusive.json()
    assert exc["base_pre_tax_inr"] == 100.0
    assert exc["product_gst_inr"] == 18.0
    assert exc["gst_on_fee_inr"] == 1.8
    assert exc["final_payable_inr"] == 132.8


@pytest.mark.asyncio
async def test_bundle_quantity_and_unit_price_comparisons_are_dimension_safe(client: AsyncClient):
    bundle = await client.post(
        "/api/v1/nextgen/price/bundle-value",
        json={
            "bundle_name": "Synthetic bundle",
            "bundle_price": "200.00",
            "components": [
                {"name": "Wanted item", "standalone_price": "80.00", "quantity": "2", "needed_by_user": True},
                {"name": "Unwanted add-on", "standalone_price": "140.00", "quantity": "1", "needed_by_user": False},
            ],
        },
    )
    assert bundle.status_code == 200
    body = bundle.json()
    assert body["all_components_standalone_inr"] == 300.0
    assert body["needed_components_standalone_inr"] == 160.0
    assert body["headline_bundle_discount_inr"] == 100.0
    assert body["true_personal_net_value_inr"] == -40.0
    assert body["verdict"] == "FORCED_ADDON_TRAP"

    mass = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "1 kg", "total_price": "180.00", "quantity": "1", "unit": "kg"},
                {"label": "500 g", "total_price": "80.00", "quantity": "500", "unit": "g"},
            ]
        },
    )
    assert mass.status_code == 200
    assert mass.json()["best_value_option"]["label"] == "500 g"
    assert mass.json()["best_value_option"]["normalized_unit_price_exact_inr"] == 16.0

    mixed = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "Mass", "total_price": "10", "quantity": "100", "unit": "g"},
                {"label": "Volume", "total_price": "10", "quantity": "100", "unit": "ml"},
            ]
        },
    )
    assert mixed.status_code == 200
    assert mixed.json()["comparable_same_dimension"] is False
    assert mixed.json()["best_value_option"] is None


@pytest.mark.asyncio
async def test_merchant_resolution_uses_catalog_alias_and_never_hardcodes_unknown_to_amazon(
    db_session: AsyncSession,
):
    engine = RecommendationEngine(db_session)
    amazon = (
        await db_session.execute(select(Merchant).where(Merchant.name == "Amazon India"))
    ).scalar_one()

    merchant_id, category_id, category_code = await engine._resolve_merchant("AMZN")
    assert merchant_id == amazon.id
    assert category_id == amazon.category_id
    assert category_code == "ECOMMERCE"

    unknown_id, unknown_category_id, unknown_category = await engine._resolve_merchant(
        "Synthetic Unlisted Merchant 49281"
    )
    assert (unknown_id, unknown_category_id, unknown_category) == (None, None, None)

    recommendations = await engine.calculate_for_purchase(
        amount=Decimal("1000.00"), merchant_name_raw="Synthetic Unlisted Merchant 49281"
    )
    assert all(
        result.offer is None or "amazon" not in result.offer.title.casefold()
        for result in recommendations
    )
