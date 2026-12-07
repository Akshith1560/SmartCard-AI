"""
Comprehensive deterministic unit & scenario tests for RecommendationEngine.
Verifies every financial edge case specified in SmartCard AI requirements.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.banks import Bank, CardCategory, CardNetwork, CardProduct, RewardType
from app.models.merchants import Merchant, MerchantCategory
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
from app.models.payment_methods import CardNetwork as PMNetwork, PaymentMethod, PaymentMethodType
from app.models.recommendations import ConfidenceLevel
from app.services.recommendation.engine import RecommendationEngine


@pytest.mark.asyncio
async def test_cashback_cap_enforced(db_session: AsyncSession):
    """₹25,000 purchase, 5% cashback capped at ₹500 -> cashback must equal ₹500, not ₹1,250."""
    now = datetime.now(timezone.utc)
    bank = Bank(name="Test Cap Bank", short_name="TCB")
    db_session.add(bank)
    await db_session.flush()

    card = CardProduct(
        bank_id=bank.id,
        name="Cap Test Card",
        category=CardCategory.STANDARD,
        network=CardNetwork.VISA,
        reward_type=RewardType.POINTS,
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
    )
    db_session.add(card)
    await db_session.flush()

    pm = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.CREDIT_CARD,
        nickname="Cap Card",
        bank_id=bank.id,
        card_product_id=card.id,
        last4="1111",
        network=PMNetwork.VISA,
    )
    pm.card_product = card
    db_session.add(pm)
    await db_session.flush()

    offer = Offer(
        title="5% Cashback Cap ₹500",
        description="Capped cashback",
        bank_id=bank.id,
        payment_method_types=["CREDIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.CASHBACK,
        discount_type=DiscountType.PERCENTAGE,
        discount_value=Decimal("5"),
        max_discount_amount=Decimal("500"),
        applicable_categories=[],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=10),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    db_session.add(offer)
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("25000.00"),
        user_payment_methods=[pm],
    )
    cb_opts = [r for r in results if r.offer and r.offer.id == offer.id]
    assert len(cb_opts) == 1
    assert cb_opts[0].cashback_amount == Decimal("500.00")
    assert cb_opts[0].net_benefit == Decimal("500.00")


@pytest.mark.asyncio
async def test_minimum_transaction_excludes_offer(db_session: AsyncSession):
    """₹1,500 purchase with ₹2,000 minimum requirement -> offer excluded and logged in excluded_offers."""
    now = datetime.now(timezone.utc)
    bank = Bank(name="Min Spend Bank", short_name="MSB")
    db_session.add(bank)
    await db_session.flush()

    pm = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.DEBIT_CARD,
        nickname="Min Spend Debit",
        bank_id=bank.id,
        last4="2222",
        network=PMNetwork.VISA,
    )
    pm.card_product = None

    offer = Offer(
        title="₹300 Off Min ₹2,000",
        description="Requires ₹2,000+",
        bank_id=bank.id,
        payment_method_types=["DEBIT_CARD"],
        eligible_card_product_ids=[],
        offer_type=OfferType.INSTANT_DISCOUNT,
        discount_type=DiscountType.FLAT_AMOUNT,
        discount_value=Decimal("300"),
        min_transaction_amount=Decimal("2000"),
        applicable_categories=[],
        valid_from=now - timedelta(days=1),
        valid_until=now + timedelta(days=10),
        verification_status=VerificationStatus.VERIFIED,
        is_active=True,
    )
    db_session.add(offer)
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("1500.00"),
        user_payment_methods=[pm],
    )
    assert all(r.offer is None or r.offer.id != offer.id for r in results)
    assert any(e.offer_id == offer.id for e in engine.last_excluded_offers)


@pytest.mark.asyncio
async def test_expired_and_ineligible_offers_excluded(db_session: AsyncSession):
    """Expired offers and other-merchant/other-card offers must never be recommended."""
    res = await db_session.execute(select(Merchant).where(Merchant.name == "Amazon India"))
    amazon = res.scalar_one()

    pm_upi = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.UPI,
        nickname="Basic UPI",
    )
    pm_upi.card_product = None

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("10000.00"),
        merchant_id=amazon.id,
        user_payment_methods=[pm_upi],
    )
    # Expired SBI Amazon offer and Credit Card-only offers must NOT appear for UPI-only user
    for r in results:
        if r.offer:
            assert r.offer.verification_status != VerificationStatus.EXPIRED
            vu = r.offer.valid_until
            if vu.tzinfo is None:
                vu = vu.replace(tzinfo=timezone.utc)
            assert vu >= datetime.now(timezone.utc)
        if r.payment_method:
            assert r.payment_method.type != PaymentMethodType.CREDIT_CARD


@pytest.mark.asyncio
async def test_reward_point_conversion_and_realisability(db_session: AsyncSession):
    """Reward points must NEVER be assumed 1:1 cash; realisability factor applied."""
    bank = Bank(name="Points Bank", short_name="PTB")
    db_session.add(bank)
    await db_session.flush()

    card = CardProduct(
        bank_id=bank.id,
        name="Points Val Card",
        category=CardCategory.PREMIUM,
        network=CardNetwork.VISA,
        reward_type=RewardType.POINTS,
        reward_rate=Decimal("10.0"),  # 10 pts per ₹100 -> 1,000 pts on ₹10,000
        reward_point_value=Decimal("0.25"),  # ₹250 nominal -> ₹212.50 realisable @ 0.85
    )
    db_session.add(card)
    await db_session.flush()

    pm = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.CREDIT_CARD,
        nickname="Points Card",
        bank_id=bank.id,
        card_product_id=card.id,
        last4="4444",
    )
    pm.card_product = card
    db_session.add(pm)
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("10000.00"),
        user_payment_methods=[pm],
    )
    card_res = next(r for r in results if r.payment_method and r.payment_method.id == pm.id)
    assert card_res.reward_points_earned == 1000
    assert card_res.reward_monetary_value == Decimal("212.50")  # 1000 * 0.25 * 0.85


@pytest.mark.asyncio
async def test_emi_reducing_balance_and_gst_on_processing_fee(db_session: AsyncSession):
    """Verify reducing balance EMI, 18% GST on processing fee, and foregone cashback comparison."""
    engine = RecommendationEngine(db_session)
    emi = engine.calculate_emi_comparison(
        purchase_amount=Decimal("30000.00"),
        emi_months=6,
        annual_interest_rate=Decimal("15.0"),
        processing_fee=Decimal("500.00"),
        foregone_cashback=Decimal("1500.00"),
    )
    assert emi.gst_on_processing_fee == Decimal("90.00")  # 18% of 500
    assert emi.total_interest > Decimal("0")
    assert emi.total_emi_cost == emi.total_interest + Decimal("590.00")
    assert emi.is_emi_beneficial is False
    assert emi.emi_additional_cost == emi.total_emi_cost + Decimal("1500.00")

    # No-cost EMI with zero fee & zero foregone cashback -> identical cost
    nc = engine.calculate_emi_comparison(
        purchase_amount=Decimal("12000.00"),
        emi_months=6,
        annual_interest_rate=Decimal("0"),
        processing_fee=Decimal("0"),
    )
    assert nc.monthly_emi == Decimal("2000.00")
    assert nc.total_interest == Decimal("0.00")
    assert nc.emi_additional_cost == Decimal("0.00")


@pytest.mark.asyncio
async def test_fuel_surcharge_and_gst_deducted_when_no_waiver(db_session: AsyncSession):
    """Fuel purchase on card without waiver deducts 1% surcharge + 18% GST on surcharge."""
    bank = Bank(name="Fuel Bank", short_name="FLB")
    db_session.add(bank)
    await db_session.flush()

    card = CardProduct(
        bank_id=bank.id,
        name="No Fuel Waiver Card",
        category=CardCategory.BASIC,
        network=CardNetwork.VISA,
        reward_type=RewardType.CASHBACK,
        reward_rate=Decimal("0"),
        reward_point_value=Decimal("0"),
        fuel_surcharge_waiver=False,
    )
    db_session.add(card)
    await db_session.flush()

    pm = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.CREDIT_CARD,
        nickname="No Waiver Card",
        bank_id=bank.id,
        card_product_id=card.id,
        last4="5555",
    )
    pm.card_product = card
    db_session.add(pm)
    await db_session.flush()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("2000.00"),
        category_code="FUEL",
        user_payment_methods=[pm],
    )
    card_opt = next(r for r in results if r.payment_method and r.payment_method.id == pm.id)
    assert card_opt.fuel_surcharge == Decimal("20.00")
    assert card_opt.gst_on_charges == Decimal("3.60")
    assert card_opt.final_payable_amount == Decimal("2023.60")
    assert card_opt.net_benefit == Decimal("-23.60")


@pytest.mark.asyncio
async def test_minor_safe_mode_blocks_credit_cards(db_session: AsyncSession):
    """Under-18 user must NEVER receive credit card recommendations even if attached."""
    pm_cc = PaymentMethod(
        user_id=uuid.uuid4(),
        type=PaymentMethodType.CREDIT_CARD,
        nickname="Blocked Adult Card",
        last4="9999",
    )
    pm_cc.card_product = None
    pm_upi = PaymentMethod(
        user_id=pm_cc.user_id,
        type=PaymentMethodType.UPI,
        nickname="Student UPI",
    )
    pm_upi.card_product = None

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("5000.00"),
        user_payment_methods=[pm_cc, pm_upi],
        is_minor=True,
    )
    for r in results:
        if r.payment_method:
            assert r.payment_method.type != PaymentMethodType.CREDIT_CARD


@pytest.mark.asyncio
async def test_no_card_user_and_missing_data_honesty(db_session: AsyncSession):
    """User with zero payment methods & unknown merchant gets UPI/Wallet fallback + INSUFFICIENT_DATA confidence."""
    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("750.00"),
        merchant_name_raw="Unknown Local Kirana",
        user_payment_methods=[],
    )
    assert len(results) >= 1
    assert any(r.confidence_level == ConfidenceLevel.INSUFFICIENT_DATA for r in results)


@pytest.mark.asyncio
async def test_conflicting_offers_no_double_counting_and_highest_wins(db_session: AsyncSession):
    """Multiple offers on same merchant/card must rank highest net benefit #1 without double-counting."""
    res = await db_session.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.card_product), selectinload(PaymentMethod.bank))
        .where(PaymentMethod.nickname == "HDFC Millennia")
    )
    pm_hdfc = res.scalar_one()
    res_m = await db_session.execute(select(Merchant).where(Merchant.name == "Amazon India"))
    amazon = res_m.scalar_one()

    engine = RecommendationEngine(db_session)
    results = await engine.calculate_for_purchase(
        amount=Decimal("25000.00"),
        merchant_id=amazon.id,
        category_id=amazon.category_id,
        user_payment_methods=[pm_hdfc],
    )
    assert len(results) >= 2
    assert results[0].is_recommended is True
    assert results[0].net_benefit >= results[1].net_benefit
    # HDFC 10% capped at ₹1,500 instant discount + 1% base cashback on ₹23,500 (capped at ₹1,000) -> ₹1,735, NOT double-counted
    assert results[0].instant_discount == Decimal("1500.00")
    assert results[0].final_payable_amount == Decimal("23500.00")


@pytest.mark.asyncio
async def test_flipkart_offer_excludes_sbi_cashback_even_after_rename(db_session: AsyncSession):
    methods = await db_session.scalars(
        select(PaymentMethod).options(selectinload(PaymentMethod.card_product))
        .where(PaymentMethod.nickname == "SBI Cashback Card")
    )
    sbi = methods.one()
    sbi.nickname = "My shopping card"
    engine = RecommendationEngine(db_session)
    options = await engine.calculate_for_purchase(
        amount=Decimal("25000"), merchant_name_raw="Flipkart", user_payment_methods=[sbi],
    )
    assert any(option.payment_method == sbi for option in options)
    assert not any(option.offer and option.offer.exclusions == "Excludes SBI Cashback Card"
                   for option in options)
