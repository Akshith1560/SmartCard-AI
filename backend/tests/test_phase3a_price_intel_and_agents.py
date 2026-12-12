"""Phase III-A regression tests: Price Intelligence (PI-004 to PI-010) + AI Agents Offer.verified_at fix."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import select

from app.models.nextgen import HouseholdGroup
from app.models.offers import DiscountType, Offer, OfferType
from app.services.ai.agents import AgentOrchestrator


async def _login(client: AsyncClient, email: str, password: str) -> str:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


@pytest.mark.asyncio
async def test_pi005_unit_compare_validation_incompatible_and_precision(client: AsyncClient):
    # Unsupported unit -> HTTP 422
    bad_unit = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "Box A", "total_price": 100, "quantity": 1, "unit": "boxes"},
                {"label": "Box B", "total_price": 180, "quantity": 2, "unit": "boxes"},
            ]
        },
    )
    assert bad_unit.status_code == 422

    # Incompatible dimensions (kg vs l) -> no winner declared, 0% savings, explicit warning
    incompat = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "Rice 1kg", "total_price": 120, "quantity": 1, "unit": "kg"},
                {"label": "Oil 1L", "total_price": 180, "quantity": 1, "unit": "l"},
            ]
        },
    )
    assert incompat.status_code == 200
    data = incompat.json()
    assert data["comparable_same_dimension"] is False
    assert data["best_value_option"] is None
    assert data["savings_vs_worst_pct"] == 0.0
    assert data["warning"] is not None

    # Full unrounded Decimal precision ranking (₹10.004/100g vs ₹10.0049/100g both display ₹10.00)
    prec = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "Slightly Pricier", "total_price": 100.049, "quantity": 1, "unit": "kg"},
                {"label": "Slightly Cheaper", "total_price": 100.041, "quantity": 1, "unit": "kg"},
            ]
        },
    )
    assert prec.status_code == 200
    pdata = prec.json()
    assert pdata["comparable_same_dimension"] is True
    assert pdata["best_value_option"]["label"] == "Slightly Cheaper"


@pytest.mark.asyncio
async def test_pi008_promo_authenticity_null_low90d_and_origin(client: AsyncClient):
    # Manual avg_30d with NO low_90d must never crash with TypeError
    resp = await client.post(
        "/api/v1/nextgen/price/promo-authenticity",
        json={
            "product_query": "Unlisted Custom Gadget XYZ-999",
            "listed_price": 800,
            "stated_mrp": 1200,
            "manual_avg_30d": 1000,
        },
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["authenticity_verdict"] == "GENUINE_LOW_PRICE"
    assert body["low_90d_price_inr"] is None
    assert body["data_origin"] == "USER_SUPPLIED"

    # Unknown product with no benchmark -> INSUFFICIENT_HISTORY & UNAVAILABLE
    none_resp = await client.post(
        "/api/v1/nextgen/price/promo-authenticity",
        json={"product_query": "Completely Unknown Item 12345", "listed_price": 500},
    )
    assert none_resp.status_code == 200
    assert none_resp.json()["authenticity_verdict"] == "INSUFFICIENT_HISTORY"
    assert none_resp.json()["data_origin"] == "UNAVAILABLE"


@pytest.mark.asyncio
async def test_pi009_bundle_break_even_and_configurable_fee_gst(client: AsyncClient):
    # Exact break-even bundle
    be = await client.post(
        "/api/v1/nextgen/price/bundle-value",
        json={
            "bundle_name": "Exact Match Combo",
            "bundle_price": 1000,
            "components": [
                {"name": "Item A", "standalone_price": 600, "needed_by_user": True},
                {"name": "Item B", "standalone_price": 400, "needed_by_user": True},
            ],
        },
    )
    assert be.status_code == 200
    assert be.json()["verdict"] == "BREAK_EVEN_BUNDLE"
    assert be.json()["true_personal_net_value_inr"] == 0.0

    # Tax & fee breakdown with fee GST disabled
    no_fee_gst = await client.post(
        "/api/v1/nextgen/price/tax-fee-breakdown",
        json={
            "listed_price": 1180,
            "gst_rate_pct": 18,
            "gst_inclusive": True,
            "platform_or_convenience_fee": 100,
            "discount_applied": 0,
            "apply_fee_gst": False,
        },
    )
    assert no_fee_gst.status_code == 200
    t = no_fee_gst.json()
    assert t["apply_fee_gst"] is False
    assert t["gst_on_fee_inr"] == 0.0
    assert t["final_payable_inr"] == 1280.0


@pytest.mark.asyncio
async def test_pi004_strict_regional_filter_no_fallback(client: AsyncClient):
    miss = await client.get("/api/v1/nextgen/price/product-match?region=AtlantisNonExistentCity")
    assert miss.status_code == 200
    body = miss.json()
    assert body["total_matched"] == 0
    assert body["products"] == []
    assert body["requested_region"] == "AtlantisNonExistentCity"
    assert body["data_origin"] == "SEEDED_CATALOG_SNAPSHOT"


@pytest.mark.asyncio
async def test_pi010_cash_idempotency_and_delete(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}", "Idempotency-Key": f"idem-{uuid4()}"}
    payload = {"merchant_name": "Idempotent Tea Stall", "category": "FOOD", "amount": 75}

    r1 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=headers, json=payload)
    assert r1.status_code == 201
    assert r1.json()["deduplicated"] is False
    entry_id = r1.json()["id"]

    r2 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=headers, json=payload)
    assert r2.status_code == 201
    assert r2.json()["id"] == entry_id
    assert r2.json()["deduplicated"] is True

    # Delete the entry cleanly
    del_resp = await client.delete(
        f"/api/v1/nextgen/experience/cash-digital-bridge/{entry_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert del_resp.status_code == 204

    # Deleting again returns 404
    del_again = await client.delete(
        f"/api/v1/nextgen/experience/cash-digital-bridge/{entry_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert del_again.status_code == 404


@pytest.mark.asyncio
async def test_pi006_pi007_household_readonly_consent_and_no_fake_savings(client: AsyncClient, db_session):
    # Register a fresh user so we can verify GET /household does not write to DB
    email = f"hh-readonly-{uuid4().hex[:8]}@example.com"
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPassword@123", "full_name": "Priya Nair"},
    )
    assert reg.status_code == 201, reg.text
    token = await _login(client, email, "StrongPassword@123")
    headers = {"Authorization": f"Bearer {token}"}

    before_count = len((await db_session.execute(select(HouseholdGroup))).scalars().all())
    get_hh = await client.get("/api/v1/nextgen/experience/household", headers=headers)
    assert get_hh.status_code == 200
    assert get_hh.json().get("initialized") is False
    after_count = len((await db_session.execute(select(HouseholdGroup))).scalars().all())
    assert after_count == before_count

    # Omitting consent_share_plans defaults to False -> rejected with 400
    no_consent = await client.post(
        "/api/v1/nextgen/experience/household/members",
        headers=headers,
        json={"display_name": "Rohan Nair", "preferred_payment_summary": "UPI"},
    )
    assert no_consent.status_code == 400

    # Adding a planned purchase without estimated_savings stores 0.0 (never invents 5%)
    plan = await client.post(
        "/api/v1/nextgen/experience/household/purchases",
        headers=headers,
        json={
            "item_name": "Air Purifier",
            "target_merchant": "Croma",
            "estimated_amount": 10000,
            "assigned_member_name": "Priya Nair",
        },
    )
    assert plan.status_code == 201, plan.text
    pbody = plan.json()
    assert pbody["estimated_savings"] == 0.0
    assert pbody["savings_basis"] == "UNAVAILABLE_NO_VERIFIED_OFFER"

    # Invalid assigned_member_id -> 400
    bad_member = await client.post(
        "/api/v1/nextgen/experience/household/purchases",
        headers=headers,
        json={
            "item_name": "Router",
            "target_merchant": "Amazon India",
            "estimated_amount": 3000,
            "assigned_member_id": str(uuid4()),
        },
    )
    assert bad_member.status_code == 400


@pytest.mark.asyncio
async def test_ai_agents_financial_research_uses_offer_verified_at(db_session):
    """Ensure _run_financial_research works against a real Offer row without AttributeError on last_verified_at."""
    now = datetime.now(timezone.utc)
    offer = Offer(
        title="TestBank SuperCashback Offer on Flipkart",
        description="10% instant discount up to Rs 1500",
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("10.00"),
        max_discount_amount=Decimal("1500.00"),
        min_transaction_amount=Decimal("5000.00"),
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=30),
        is_active=True,
        source_url="https://www.hdfcbank.com/personal/pay/cards/credit-cards/offers",
        verified_at=now,
    )
    db_session.add(offer)
    await db_session.flush()

    orch = AgentOrchestrator(db_session)
    tool_trace: list[dict] = []
    structured, summary, source_refs, warnings = await orch._run_financial_research(
        {
            "claim": "TestBank SuperCashback Offer on Flipkart gives 10% off",
            "merchant_hint": "Flipkart",
            "source_url": "https://www.hdfcbank.com/personal/pay/cards/credit-cards/offers",
        },
        tool_trace,
    )
    assert len(structured["matched_offers"]) >= 1
    assert any("Flipkart" in title for title in structured["matched_offers"])
    assert any(t["tool"] == "freshness_checker" for t in tool_trace)
