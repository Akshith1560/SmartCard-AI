"""Phase III-A regression tests: Price Intelligence (PI-004 to PI-010) + AI Agents Offer.verified_at fix."""
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.models.nextgen import CashExpenseRecord, HouseholdGroup
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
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
async def test_pr24_cash_idempotency_db_backed_concurrent_and_user_scoped(client: AsyncClient, db_session):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    shared_key = f"idem-race-{uuid4()}"
    headers = {"Authorization": f"Bearer {token}", "Idempotency-Key": shared_key}
    payload = {"merchant_name": "Concurrent Cafe", "category": "FOOD", "amount": 120}

    r1 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=headers, json=payload)
    r2 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=headers, json=payload)
    assert r1.status_code == 201 and r2.status_code == 201
    assert r1.json()["id"] == r2.json()["id"]
    assert r1.json()["deduplicated"] is False
    assert r2.json()["deduplicated"] is True

    rows = (
        await db_session.execute(
            select(CashExpenseRecord).where(CashExpenseRecord.idempotency_key == shared_key)
        )
    ).scalars().all()
    assert len(rows) == 1

    # Verify DB-level unique constraint enforces atomicity on concurrent duplicate insert
    with pytest.raises(IntegrityError):
        async with db_session.begin_nested():
            db_session.add(
                CashExpenseRecord(
                    user_id=rows[0].user_id,
                    merchant_name="Concurrent Cafe",
                    category="FOOD",
                    amount=Decimal("120.00"),
                    idempotency_key=shared_key,
                )
            )
            await db_session.flush()

    # Multiple keyless expenses for the same user must not collide on NULL idempotency_key
    no_key_headers = {"Authorization": f"Bearer {token}"}
    k1 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=no_key_headers, json=payload)
    k2 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=no_key_headers, json=payload)
    assert k1.status_code == 201 and k2.status_code == 201
    assert k1.json()["id"] != k2.json()["id"]

    # Another user may reuse the same Idempotency-Key independently
    email2 = f"cash-user2-{uuid4().hex[:8]}@example.com"
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email2, "password": "StrongPassword@123", "full_name": "Ananya Rao"},
    )
    assert reg.status_code == 201
    token2 = await _login(client, email2, "StrongPassword@123")
    r_other = await client.post(
        "/api/v1/nextgen/experience/cash-digital-bridge",
        headers={"Authorization": f"Bearer {token2}", "Idempotency-Key": shared_key},
        json=payload,
    )
    assert r_other.status_code == 201
    assert r_other.json()["deduplicated"] is False
    assert r_other.json()["id"] != r1.json()["id"]


@pytest.mark.asyncio
async def test_pr24_promo_authenticity_manual_only_does_not_claim_catalog(client: AsyncClient):
    # Even when product_query matches a seeded catalog SKU ("Samsung 990 PRO"),
    # providing all manual benchmarks must report USER_SUPPLIED only.
    manual_all = await client.post(
        "/api/v1/nextgen/price/promo-authenticity",
        json={
            "product_query": "Samsung 990 PRO",
            "listed_price": 9000,
            "stated_mrp": 15000,
            "manual_avg_30d": 10000,
            "manual_low_90d": 9200,
        },
    )
    assert manual_all.status_code == 200, manual_all.text
    body = manual_all.json()
    assert body["data_origin"] == "USER_SUPPLIED"
    assert body["history_source"] == "User-supplied benchmark"
    assert body["history_as_of"] is None

    # Providing only manual_avg_30d for a seeded SKU supplements low_90d from catalog -> hybrid origin
    hybrid = await client.post(
        "/api/v1/nextgen/price/promo-authenticity",
        json={
            "product_query": "Samsung 990 PRO",
            "listed_price": 9000,
            "stated_mrp": 15000,
            "manual_avg_30d": 10000,
        },
    )
    assert hybrid.status_code == 200, hybrid.text
    hbody = hybrid.json()
    assert hbody["data_origin"] == "USER_SUPPLIED_AND_SEEDED_CATALOG"
    assert "supplemented with SmartCard Seeded Catalogue Snapshot" in hbody["history_source"]


@pytest.mark.asyncio
async def test_ai_agents_financial_research_requires_verified_status_and_verified_at(db_session):
    """Ensure _run_financial_research checks both VerificationStatus.VERIFIED and verified_at without updated_at fallback."""
    now = datetime.now(timezone.utc)
    tag = uuid4().hex[:6]
    # Isolate this test session's active offers so the 40-row catalog lookup includes our test rows
    await db_session.execute(update(Offer).values(is_active=False))

    verified_fresh = Offer(
        title=f"VerifiedFreshOffer-{tag}",
        description="10% instant discount",
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("10.00"),
        max_discount_amount=Decimal("1500.00"),
        min_transaction_amount=Decimal("5000.00"),
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=30),
        is_active=True,
        source_url="https://www.hdfcbank.com/personal/pay/cards/credit-cards/offers",
        verification_status=VerificationStatus.VERIFIED,
        verified_at=now,
    )
    unverified_with_ts = Offer(
        title=f"UnverifiedWithTs-{tag}",
        description="5% cashback",
        offer_type=OfferType.CASHBACK,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("5.00"),
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=30),
        is_active=True,
        source_url="https://www.hdfcbank.com/personal/pay/cards/credit-cards/offers",
        verification_status=VerificationStatus.UNVERIFIED,
        verified_at=now,
    )
    verified_no_ts = Offer(
        title=f"VerifiedNoTs-{tag}",
        description="5% cashback",
        offer_type=OfferType.CASHBACK,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("5.00"),
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=30),
        is_active=True,
        source_url="https://www.hdfcbank.com/personal/pay/cards/credit-cards/offers",
        verification_status=VerificationStatus.VERIFIED,
        verified_at=None,
        updated_at=now,
    )
    db_session.add_all([verified_fresh, unverified_with_ts, verified_no_ts])
    await db_session.flush()

    orch = AgentOrchestrator(db_session)

    # 1. VERIFIED + fresh verified_at -> OK, source_ref carries verified_at
    trace1: list[dict] = []
    structured1, _, refs1, _ = await orch._run_financial_research(
        {"claim": f"Check {verified_fresh.title}", "merchant_hint": verified_fresh.title, "source_url": verified_fresh.source_url},
        trace1,
    )
    assert verified_fresh.title in structured1["matched_offers"]
    fc1 = next(t for t in trace1 if t["tool"] == "freshness_checker")
    assert fc1["status"] == "OK"
    assert refs1[0]["verified_at"] is not None

    # 2. UNVERIFIED + fresh verified_at -> WARN, source_ref verified_at is None
    trace2: list[dict] = []
    _, _, refs2, _ = await orch._run_financial_research(
        {"claim": f"Check {unverified_with_ts.title}", "merchant_hint": unverified_with_ts.title, "source_url": unverified_with_ts.source_url},
        trace2,
    )
    fc2 = next(t for t in trace2 if t["tool"] == "freshness_checker")
    assert fc2["status"] == "WARN"
    assert refs2[0]["verified_at"] is None

    # 3. VERIFIED + missing verified_at (even with fresh updated_at) -> WARN, no updated_at fallback
    trace3: list[dict] = []
    _, _, refs3, _ = await orch._run_financial_research(
        {"claim": f"Check {verified_no_ts.title}", "merchant_hint": verified_no_ts.title, "source_url": verified_no_ts.source_url},
        trace3,
    )
    fc3 = next(t for t in trace3 if t["tool"] == "freshness_checker")
    assert fc3["status"] == "WARN"
    assert refs3[0]["verified_at"] is None


@pytest.mark.asyncio
async def test_bundle54_idempotency_length_and_payload_conflict(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    base_payload = {"merchant_name": "Conflict Cafe", "category": "FOOD", "amount": 150, "notes": "coffee"}

    # >128-char Idempotency-Key must be rejected with 422 instead of silently truncated
    oversized_key = "k" * 129
    bad_len = await client.post(
        "/api/v1/nextgen/experience/cash-digital-bridge",
        headers={"Authorization": f"Bearer {token}", "Idempotency-Key": oversized_key},
        json=base_payload,
    )
    assert bad_len.status_code == 422

    # Valid key: first insert succeeds, identical replay deduplicates, mutated payload returns 409
    key = f"idem-conflict-{uuid4()}"
    hdrs = {"Authorization": f"Bearer {token}", "Idempotency-Key": key}
    r1 = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=hdrs, json=base_payload)
    assert r1.status_code == 201 and r1.json()["deduplicated"] is False

    r_same = await client.post("/api/v1/nextgen/experience/cash-digital-bridge", headers=hdrs, json=base_payload)
    assert r_same.status_code == 201 and r_same.json()["deduplicated"] is True
    assert r_same.json()["id"] == r1.json()["id"]

    r_diff_amt = await client.post(
        "/api/v1/nextgen/experience/cash-digital-bridge",
        headers=hdrs,
        json={**base_payload, "amount": 250},
    )
    assert r_diff_amt.status_code == 409


@pytest.mark.asyncio
async def test_bundle54_unit_compare_extreme_bounds_and_mrp_provenance(client: AsyncClient):
    # Extreme 1e-24 quantity must return 422 instead of raising decimal.InvalidOperation
    extreme = await client.post(
        "/api/v1/nextgen/price/unit-compare",
        json={
            "items": [
                {"label": "Tiny", "total_price": 1, "quantity": "1e-24", "unit": "unit"},
                {"label": "Normal", "total_price": 10, "quantity": 1, "unit": "unit"},
            ]
        },
    )
    assert extreme.status_code == 422

    # Matched SKU with manual avg_30d & low_90d but omitted stated_mrp:
    # history must remain USER_SUPPLIED with history_as_of=None, while mrp_source is SEEDED_CATALOG_SNAPSHOT
    resp = await client.post(
        "/api/v1/nextgen/price/promo-authenticity",
        json={
            "product_query": "Samsung 990 PRO",
            "listed_price": 9000,
            "manual_avg_30d": 10000,
            "manual_low_90d": 9200,
        },
    )
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["data_origin"] == "USER_SUPPLIED"
    assert body["history_source"] == "User-supplied benchmark"
    assert body["history_as_of"] is None
    assert body["mrp_source"] == "SEEDED_CATALOG_SNAPSHOT"
    assert body["stated_mrp_inr"] is not None


@pytest.mark.asyncio
async def test_bundle54_offer_freshness_exact_14_day_cutoff(db_session):
    now = datetime.now(timezone.utc)
    tag = uuid4().hex[:6]
    await db_session.execute(update(Offer).values(is_active=False))

    just_over_14d = Offer(
        title=f"JustOver14Days-{tag}",
        description="10% discount",
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("10.00"),
        valid_from=now - timedelta(days=20),
        valid_until=now + timedelta(days=20),
        is_active=True,
        source_url="https://www.hdfcbank.com/personal/pay/cards/credit-cards/offers",
        verification_status=VerificationStatus.VERIFIED,
        verified_at=now - timedelta(days=14, hours=12),
    )
    db_session.add(just_over_14d)
    await db_session.flush()

    orch = AgentOrchestrator(db_session)
    trace: list[dict] = []
    await orch._run_financial_research(
        {"claim": f"Check {just_over_14d.title}", "merchant_hint": just_over_14d.title, "source_url": just_over_14d.source_url},
        trace,
    )
    fc = next(t for t in trace if t["tool"] == "freshness_checker")
    assert fc["status"] == "WARN"


@pytest.mark.asyncio
async def test_bundle54_household_default_assignee_fits_schema(client: AsyncClient):
    long_name = "A" * 150
    email = f"longname-{uuid4().hex[:8]}@example.com"
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "StrongPassword@123", "full_name": long_name},
    )
    assert reg.status_code == 201, reg.text
    token = await _login(client, email, "StrongPassword@123")
    resp = await client.post(
        "/api/v1/nextgen/experience/household/purchases",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "item_name": "Monitor",
            "target_merchant": "Amazon India",
            "estimated_amount": 18000,
        },
    )
    assert resp.status_code == 201, resp.text
    assert len(resp.json()["assigned_member_name"]) == 120


def test_bundle54_alembic_cash_idempotency_migration_roundtrip(tmp_path, monkeypatch):
    import sqlite3
    from pathlib import Path as _Path
    from alembic import command
    from alembic.config import Config
    from app.core.config import settings

    backend_root = _Path(__file__).resolve().parents[1]
    database = tmp_path / "cash_idempotency_migration.db"
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{database}")
    cfg = Config(str(backend_root / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_root / "alembic"))

    # 1. Upgrade to previous head and insert pre-existing user + cash expense row
    command.upgrade(cfg, "62b8d1ef3027")
    user_id = uuid4().hex
    expense_id = uuid4().hex
    with sqlite3.connect(database) as conn:
        conn.execute(
            """INSERT INTO users
               (id, email, hashed_password, full_name, is_active, is_verified, is_admin,
                consent_data_processing, consent_marketing, created_at, updated_at, session_version)
               VALUES (?, ?, ?, ?, 1, 1, 0, 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)""",
            (user_id, "cash.mig@example.com", "synthetic-hash", "Migration User"),
        )
        conn.execute(
            """INSERT INTO cash_expense_records
               (id, user_id, merchant_name, category, amount, spent_at, created_at)
               VALUES (?, ?, 'Legacy Kirana', 'GROCERIES', 420.50, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
            (expense_id, user_id),
        )

    # 2. Upgrade to head (73c9e2a41054): existing row preserved + unique index enforced
    command.upgrade(cfg, "head")
    with sqlite3.connect(database) as conn:
        assert conn.execute("SELECT version_num FROM alembic_version").fetchall() == [("73c9e2a41054",)]
        cols = [r[1] for r in conn.execute("PRAGMA table_info(cash_expense_records)").fetchall()]
        assert "idempotency_key" in cols
        row = conn.execute(
            "SELECT merchant_name, amount, idempotency_key FROM cash_expense_records WHERE id = ?",
            (expense_id,),
        ).fetchone()
        assert row == ("Legacy Kirana", 420.5, None)

        conn.execute(
            """INSERT INTO cash_expense_records
               (id, user_id, merchant_name, category, amount, idempotency_key, spent_at, created_at)
               VALUES (?, ?, 'Shop A', 'FOOD', 100.00, 'idem-k1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
            (uuid4().hex, user_id),
        )
        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(
                """INSERT INTO cash_expense_records
                   (id, user_id, merchant_name, category, amount, idempotency_key, spent_at, created_at)
                   VALUES (?, ?, 'Shop A', 'FOOD', 100.00, 'idem-k1', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
                (uuid4().hex, user_id),
            )

    # 3. Downgrade cleanly to 62b8d1ef3027: existing row still preserved
    command.downgrade(cfg, "62b8d1ef3027")
    with sqlite3.connect(database) as conn:
        assert conn.execute("SELECT version_num FROM alembic_version").fetchall() == [("62b8d1ef3027",)]
        cols = [r[1] for r in conn.execute("PRAGMA table_info(cash_expense_records)").fetchall()]
        assert "idempotency_key" not in cols
        row = conn.execute(
            "SELECT merchant_name, amount FROM cash_expense_records WHERE id = ?",
            (expense_id,),
        ).fetchone()
        assert row == ("Legacy Kirana", 420.5)

    # 4. Re-upgrade to head (73c9e2a41054)
    command.upgrade(cfg, "head")
    with sqlite3.connect(database) as conn:
        assert conn.execute("SELECT version_num FROM alembic_version").fetchall() == [("73c9e2a41054",)]
        cols = [r[1] for r in conn.execute("PRAGMA table_info(cash_expense_records)").fetchall()]
        assert "idempotency_key" in cols
        row = conn.execute(
            "SELECT merchant_name, amount, idempotency_key FROM cash_expense_records WHERE id = ?",
            (expense_id,),
        ).fetchone()
        assert row == ("Legacy Kirana", 420.5, None)
