"""
Phase 3 Deterministic Golden-Value Regression Tests for RecommendationEngine,
Financial Precision, Provenance, Transaction Atomicity, and Alembic Revisions.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.banks import Bank, CardCategory, CardNetwork, CardProduct, RewardType
from app.models.merchants import Merchant, MerchantCategory
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
from app.models.payment_methods import CardNetwork as PMNetwork, PaymentMethod, PaymentMethodType
from app.models.recommendations import ConfidenceLevel
from app.services.recommendation.engine import (
    DEFAULT_POINT_REALISABILITY,
    RecommendationEngine,
    _round2,
)


async def _create_bank_card_pm(
    db_session: AsyncSession,
    *,
    bank_name: str,
    short_name: str,
    card_name: str,
    reward_type: RewardType = RewardType.CASHBACK,
    reward_rate: Decimal = Decimal("1.0"),
    reward_point_value: Decimal = Decimal("0.25"),
    reward_cap_monthly: Decimal | None = None,
    annual_fee: Decimal = Decimal("0.00"),
    annual_fee_waiver_spend: Decimal | None = None,
    fuel_surcharge_waiver: bool = False,
    redemption_restrictions: str | None = None,
    effective_from: datetime | None = None,
) -> tuple[Bank, CardProduct, PaymentMethod]:
    bank = Bank(name=bank_name, short_name=short_name)
    db_session.add(bank)
    await db_session.flush()

    card = CardProduct(
        bank_id=bank.id,
        name=card_name,
        category=CardCategory.PREMIUM,
        network=CardNetwork.VISA,
        reward_type=reward_type,
        reward_rate=reward_rate,
        reward_point_value=reward_point_value,
        reward_cap_monthly=reward_cap_monthly,
        annual_fee=annual_fee,
        annual_fee_waiver_spend=annual_fee_waiver_spend,
        fuel_surcharge_waiver=fuel_surcharge_waiver,
        redemption_restrictions=redemption_restrictions,
        effective_from=effective_from,
    )
    db_session.add(card)
    await db_session.flush()

    pm = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.CREDIT_CARD,
        nickname=card_name,
        bank_id=bank.id,
        card_product_id=card.id,
        last4="7788",
        network=PMNetwork.VISA,
    )
    pm.card_product = card
    db_session.add(pm)
    await db_session.flush()
    return bank, card, pm


@pytest.mark.asyncio
async def test_merchant_and_category_specific_offers(db_session: AsyncSession):
    """Merchant-scoped and category-scoped offers only match their intended target."""
    now = datetime.now(timezone.utc)
    bank, _, pm = await _create_bank_card_pm(
        db_session,
        bank_name="Golden Scope Bank",
        short_name="GSB",
        card_name="Scope Card",
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
    )

    cat = MerchantCategory(name="Golden Dining", code="GDINE")
    other_cat = MerchantCategory(name="Golden Travel", code="GTRAV")
    db_session.add_all([cat, other_cat])
    await db_session.flush()

    merchant = Merchant(name="Golden Bistro", category_id=cat.id, aliases=["bistro"])
    other_merchant = Merchant(name="Golden Airlines", category_id=other_cat.id, aliases=[])
    db_session.add_all([merchant, other_merchant])
    await db_session.flush()

    merchant_offer = Offer(
        title="₹400 Off Golden Bistro",
        description="Merchant-specific offer",
        bank_id=bank.id,
        merchant_id=merchant.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("400"),
        applicable_categories=[],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=5),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    cat_offer = Offer(
        title="10% Dining Category Cashback",
        description="Category-specific offer",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.CASHBACK,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("10"),
        max_discount_amount=Decimal("250"),
        applicable_categories=["GDINE"],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=5),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    db_session.add_all([merchant_offer, cat_offer])
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    # Matching merchant & category -> both offers appear
    dining_results = await engine.calculate_for_purchase(
        amount=Decimal("2000.00"),
        merchant_id=merchant.id,
        category_id=cat.id,
        user_payment_methods=[pm],
    )
    matched_ids = {r.offer.id for r in dining_results if r.offer}
    assert merchant_offer.id in matched_ids
    assert cat_offer.id in matched_ids

    # Different merchant & category -> neither offer applies
    travel_results = await engine.calculate_for_purchase(
        amount=Decimal("2000.00"),
        merchant_id=other_merchant.id,
        category_id=other_cat.id,
        user_payment_methods=[pm],
    )
    travel_offer_ids = {r.offer.id for r in travel_results if r.offer}
    assert merchant_offer.id not in travel_offer_ids
    assert cat_offer.id not in travel_offer_ids


@pytest.mark.asyncio
async def test_overlapping_offers_anti_double_counting(db_session: AsyncSession):
    """Overlapping offers on the same card/merchant are never summed together; highest wins."""
    now = datetime.now(timezone.utc)
    bank, _, pm = await _create_bank_card_pm(
        db_session,
        bank_name="Overlap Bank",
        short_name="OVB",
        card_name="Overlap Card",
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
    )
    o1 = Offer(
        title="Flat ₹300 Off",
        description="Offer 1",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("300"),
        applicable_categories=[],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=5),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    o2 = Offer(
        title="Flat ₹750 Off",
        description="Offer 2",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("750"),
        applicable_categories=[],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=5),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    db_session.add_all([o1, o2])
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("5000.00"),
        user_payment_methods=[pm],
    )
    assert results[0].offer.id == o2.id
    assert results[0].instant_discount == Decimal("750.00")
    assert results[0].net_benefit == Decimal("750.00")
    assert results[0].final_payable_amount == Decimal("4250.00")
    # Never 300 + 750 = 1050
    assert all(r.instant_discount <= Decimal("750.00") for r in results)


@pytest.mark.asyncio
async def test_monthly_reward_caps_for_cashback_points_and_miles(db_session: AsyncSession):
    """Monthly caps are strictly enforced across CASHBACK, POINTS, and MILES cards."""
    _, _, pm_cb = await _create_bank_card_pm(
        db_session,
        bank_name="Cap CB Bank",
        short_name="CCB",
        card_name="Cap CB Card",
        reward_type=RewardType.CASHBACK,
        reward_rate=Decimal("5.0"),
        reward_point_value=Decimal("1.0"),
        reward_cap_monthly=Decimal("500.00"),
    )
    _, _, pm_pts = await _create_bank_card_pm(
        db_session,
        bank_name="Cap Pts Bank",
        short_name="CPB",
        card_name="Cap Pts Card",
        reward_type=RewardType.POINTS,
        reward_rate=Decimal("10.0"),
        reward_point_value=Decimal("0.50"),
        reward_cap_monthly=Decimal("250.00"),  # max 500 pts
    )
    _, _, pm_miles = await _create_bank_card_pm(
        db_session,
        bank_name="Cap Miles Bank",
        short_name="CMB",
        card_name="Cap Miles Card",
        reward_type=RewardType.MILES,
        reward_rate=Decimal("8.0"),
        reward_point_value=Decimal("0.50"),
        reward_cap_monthly=Decimal("200.00"),  # max 400 miles
    )

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("20000.00"),
        user_payment_methods=[pm_cb, pm_pts, pm_miles],
    )

    cb_res = next(r for r in results if r.payment_method and r.payment_method.id == pm_cb.id and r.offer is None)
    assert cb_res.cashback_amount == Decimal("500.00")

    pts_res = next(r for r in results if r.payment_method and r.payment_method.id == pm_pts.id and r.offer is None)
    assert pts_res.reward_points_earned == 500
    assert pts_res.reward_monetary_value == _round2(Decimal("500") * Decimal("0.50") * DEFAULT_POINT_REALISABILITY)

    miles_res = next(r for r in results if r.payment_method and r.payment_method.id == pm_miles.id and r.offer is None)
    assert miles_res.reward_points_earned == 400
    assert miles_res.reward_monetary_value == _round2(Decimal("400") * Decimal("0.50") * DEFAULT_POINT_REALISABILITY)


@pytest.mark.asyncio
async def test_reward_redemption_restrictions_and_annual_fee_metadata(db_session: AsyncSession):
    """Redemption restrictions surface in conditions and annual fee/waiver metadata is preserved."""
    _, card, pm = await _create_bank_card_pm(
        db_session,
        bank_name="Fee & Redemption Bank",
        short_name="FRB",
        card_name="Fee Waiver Card",
        reward_type=RewardType.POINTS,
        reward_rate=Decimal("4.0"),
        reward_point_value=Decimal("0.25"),
        annual_fee=Decimal("2500.00"),
        annual_fee_waiver_spend=Decimal("300000.00"),
        redemption_restrictions="Min 2,000 points; ₹99 redemption fee",
    )
    assert card.annual_fee == Decimal("2500.00")
    assert card.annual_fee_waiver_spend == Decimal("300000.00")

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("10000.00"),
        user_payment_methods=[pm],
    )
    res = next(r for r in results if r.payment_method and r.payment_method.id == pm.id)
    assert res.reward_points_earned == 400
    assert res.reward_monetary_value == Decimal("85.00")  # 400 * 0.25 * 0.85
    assert res.is_conditional is True
    assert any("Min 2,000 points" in c for c in res.conditions)


@pytest.mark.asyncio
async def test_fuel_surcharge_waived_vs_charged_with_18pct_gst(db_session: AsyncSession):
    """Fuel MCC 5541 charges 1% surcharge + 18% GST unless fuel_surcharge_waiver=True."""
    _, _, pm_no_waiver = await _create_bank_card_pm(
        db_session,
        bank_name="Fuel Charge Bank",
        short_name="FCB",
        card_name="Fuel Charge Card",
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
        fuel_surcharge_waiver=False,
    )
    _, _, pm_waiver = await _create_bank_card_pm(
        db_session,
        bank_name="Fuel Waiver Bank",
        short_name="FWB",
        card_name="Fuel Waiver Card",
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
        fuel_surcharge_waiver=True,
    )

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("5000.00"),
        category_code="5541",
        user_payment_methods=[pm_no_waiver, pm_waiver],
    )
    no_w = next(r for r in results if r.payment_method and r.payment_method.id == pm_no_waiver.id)
    with_w = next(r for r in results if r.payment_method and r.payment_method.id == pm_waiver.id)

    assert no_w.fuel_surcharge == Decimal("50.00")
    assert no_w.gst_on_charges == Decimal("9.00")
    assert no_w.net_benefit == Decimal("-59.00")
    assert no_w.final_payable_amount == Decimal("5059.00")

    assert with_w.fuel_surcharge == Decimal("0.00")
    assert with_w.gst_on_charges == Decimal("0.00")
    assert with_w.net_benefit == Decimal("0.00")
    assert with_w.final_payable_amount == Decimal("5000.00")


@pytest.mark.asyncio
async def test_emi_reducing_balance_golden_values_and_validation(db_session: AsyncSession):
    """Verify exact reducing-balance EMI math and invalid tenure rejection."""
    engine = RecommendationEngine(db_session)
    emi = engine.calculate_emi_comparison(
        purchase_amount=Decimal("60000.00"),
        emi_months=12,
        annual_interest_rate=Decimal("12.0"),
        processing_fee=Decimal("1000.00"),
        foregone_cashback=Decimal("1200.00"),
    )
    # Monthly rate = 1%; P=60000, n=12 -> EMI = 5330.93
    assert emi.monthly_emi == Decimal("5330.93")
    assert emi.total_payment == Decimal("63971.16")
    assert emi.total_interest == Decimal("3971.16")
    assert emi.gst_on_processing_fee == Decimal("180.00")
    assert emi.total_emi_cost == Decimal("5151.16")
    assert emi.full_payment_net_cost == Decimal("58800.00")
    assert emi.emi_additional_cost == Decimal("6351.16")
    assert emi.is_emi_beneficial is False

    with pytest.raises(ValueError, match="emi_months"):
        engine.calculate_emi_comparison(
            purchase_amount=Decimal("10000.00"),
            emi_months=0,
            annual_interest_rate=Decimal("12.0"),
        )


@pytest.mark.asyncio
async def test_effective_date_boundaries_and_offer_expiration(db_session: AsyncSession):
    """Offers are included only when valid_from <= purchase_date <= valid_until."""
    now = datetime(2026, 6, 15, 12, 0, 0, tzinfo=timezone.utc)
    bank, _, pm = await _create_bank_card_pm(
        db_session,
        bank_name="Boundary Bank",
        short_name="BNB",
        card_name="Boundary Card",
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
    )
    active_offer = Offer(
        title="Boundary Active Offer",
        description="Valid right at boundary",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("200"),
        applicable_categories=[],
        valid_from=now,
        valid_until=now,
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    future_offer = Offer(
        title="Future Offer",
        description="Starts tomorrow",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("500"),
        applicable_categories=[],
        valid_from=now + timedelta(seconds=1),
        valid_until=now + timedelta(days=5),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    expired_offer = Offer(
        title="Expired Offer",
        description="Ended 1 second ago",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("500"),
        applicable_categories=[],
        valid_from=now - timedelta(days=5),
        valid_until=now - timedelta(seconds=1),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    db_session.add_all([active_offer, future_offer, expired_offer])
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("2000.00"),
        user_payment_methods=[pm],
        purchase_date=now,
    )
    offer_ids = {r.offer.id for r in results if r.offer}
    assert active_offer.id in offer_ids
    assert future_offer.id not in offer_ids
    assert expired_offer.id not in offer_ids


@pytest.mark.asyncio
async def test_minor_mode_and_decimal_round_half_up_precision(db_session: AsyncSession):
    """Minor mode blocks credit cards while Decimal ROUND_HALF_UP preserves exact paise."""
    assert _round2(Decimal("100.005")) == Decimal("100.01")
    assert _round2(Decimal("100.004")) == Decimal("100.00")

    _, _, pm_cc = await _create_bank_card_pm(
        db_session,
        bank_name="Minor Check Bank",
        short_name="MCB",
        card_name="Minor Blocked CC",
    )
    pm_debit = PaymentMethod(
        user_id=pm_cc.user_id,
        type=PaymentMethodType.DEBIT_CARD,
        nickname="Minor Safe Debit",
        last4="1234",
        network=PMNetwork.RUPAY,
    )
    pm_debit.card_product = None
    db_session.add(pm_debit)
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("1005.50"),
        user_payment_methods=[pm_cc, pm_debit],
        is_minor=True,
    )
    assert all(
        r.payment_method is None or r.payment_method.type != PaymentMethodType.CREDIT_CARD
        for r in results
    )
    assert any(r.payment_method and r.payment_method.id == pm_debit.id for r in results)


@pytest.mark.asyncio
async def test_provenance_fields_and_unverified_confidence_levels(db_session: AsyncSession):
    """Unverified offers downgrade confidence to MEDIUM and provenance fields propagate."""
    now = datetime.now(timezone.utc)
    verified_time = now - timedelta(hours=2)
    bank, card, pm = await _create_bank_card_pm(
        db_session,
        bank_name="Provenance Bank",
        short_name="PRB",
        card_name="Provenance Card",
        effective_from=now - timedelta(days=30),
    )
    assert card.effective_from is not None

    unverified_offer = Offer(
        title="Unverified Community Deal",
        description="Needs verification",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("150"),
        applicable_categories=[],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=5),
        verification_status=VerificationStatus.UNVERIFIED,
        source_url="https://example.org/community-deal",
        verified_at=verified_time,
        is_active=True,
    )
    db_session.add(unverified_offer)
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("1500.00"),
        user_payment_methods=[pm],
    )
    res = next(r for r in results if r.offer and r.offer.id == unverified_offer.id)
    assert res.confidence_level == ConfidenceLevel.MEDIUM
    assert res.data_source == "https://example.org/community-deal"
    assert res.last_verified_at is not None


@pytest.mark.asyncio
async def test_transaction_atomicity_and_alembic_single_head(db_session: AsyncSession):
    """Failed nested transaction rolls back atomically and Alembic has a single head revision."""
    # 1. Alembic migration revision check
    backend_root = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_root / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_root / "alembic"))
    script = ScriptDirectory.from_config(alembic_cfg)
    heads = script.get_heads()
    assert heads == ["51a7c0de2026"]
    assert script.get_revision(heads[0]).down_revision == "e4b9a1c7d204"

    # 2. Transaction atomicity via savepoint rollback
    sentinel_name = f"AtomicRollbackBank-{uuid.uuid4().hex[:8]}"
    with pytest.raises(RuntimeError, match="simulated failure"):
        async with db_session.begin_nested():
            db_session.add(Bank(name=sentinel_name, short_name="ARB"))
            await db_session.flush()
            raise RuntimeError("simulated failure")

    res = await db_session.execute(select(Bank).where(Bank.name == sentinel_name))
    assert res.scalar_one_or_none() is None


def test_alembic_fresh_upgrade_head_and_passkey_step(tmp_path, monkeypatch):
    """Fresh `alembic upgrade head` and `b9c4e1a27d03 -> f6a202d954c1` both succeed cleanly."""
    from app.core.config import settings

    backend_root = Path(__file__).resolve().parents[1]

    # 1. Fresh upgrade to head
    fresh_db = tmp_path / "fresh_head.db"
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{fresh_db}")
    cfg_fresh = Config(str(backend_root / "alembic.ini"))
    cfg_fresh.set_main_option("script_location", str(backend_root / "alembic"))
    command.upgrade(cfg_fresh, "head")

    # 2. Stepwise upgrade b9c4e1a27d03 -> f6a202d954c1
    step_db = tmp_path / "step_upgrade.db"
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{step_db}")
    cfg_step = Config(str(backend_root / "alembic.ini"))
    cfg_step.set_main_option("script_location", str(backend_root / "alembic"))
    command.upgrade(cfg_step, "b9c4e1a27d03")
    command.upgrade(cfg_step, "f6a202d954c1")

def test_password_recovery_migration_preserves_existing_user(tmp_path, monkeypatch):
    import sqlite3
    from app.core.config import settings

    backend_root = Path(__file__).resolve().parents[1]
    database = tmp_path / "existing_user.db"
    monkeypatch.setattr(settings, "DATABASE_URL", f"sqlite+aiosqlite:///{database}")
    cfg = Config(str(backend_root / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_root / "alembic"))
    command.upgrade(cfg, "e4b9a1c7d204")

    user_id = uuid.uuid4().hex
    with sqlite3.connect(database) as conn:
        conn.execute(
            """INSERT INTO users
               (id, email, hashed_password, full_name, is_active, is_verified, is_admin,
                consent_data_processing, consent_marketing, created_at, updated_at)
               VALUES (?, ?, ?, ?, 1, 1, 0, 1, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)""",
            (user_id, "migration.fixture@example.com", "synthetic-fixture-hash", "Existing Fixture"),
        )

    command.upgrade(cfg, "head")
    with sqlite3.connect(database) as conn:
        row = conn.execute(
            "SELECT email, hashed_password, full_name, is_active, session_version FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        assert row == ("migration.fixture@example.com", "synthetic-fixture-hash", "Existing Fixture", 1, 0)
        assert conn.execute("SELECT version_num FROM alembic_version").fetchall() == [("51a7c0de2026",)]
