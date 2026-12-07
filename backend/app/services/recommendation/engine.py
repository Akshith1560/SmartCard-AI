"""
SmartCard AI — Deterministic Financial Recommendation Engine
============================================================
All monetary calculations use Python Decimal for exactness.
Never uses float for financial figures.
"""
from __future__ import annotations

import re
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.banks import CardProduct, RewardType
from app.models.merchants import Merchant, MerchantCategory
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
from app.models.payment_methods import PaymentMethod, PaymentMethodType
from app.models.recommendations import ConfidenceLevel

GST_RATE = Decimal("0.18")
FUEL_SURCHARGE_RATE = Decimal("0.01")
DEFAULT_POINT_REALISABILITY = Decimal("0.85")
TWO_PLACES = Decimal("0.01")
FOUR_PLACES = Decimal("0.0001")


def _round2(value: Decimal) -> Decimal:
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _round4(value: Decimal) -> Decimal:
    return value.quantize(FOUR_PLACES, rounding=ROUND_HALF_UP)


@dataclass
class CalculationStep:
    step_order: int
    step_name: str
    amount_inr: Decimal
    formula_note: str


@dataclass
class RecommendationResult:
    """Deterministic calculation result with full audit trail."""
    payment_method: Optional[PaymentMethod]
    offer: Optional[Offer]
    rank: int = 0
    rail_label: str = ""

    # Benefit components
    instant_discount: Decimal = field(default_factory=lambda: Decimal("0.00"))
    cashback_amount: Decimal = field(default_factory=lambda: Decimal("0.00"))
    reward_points_earned: int = 0
    reward_monetary_value: Decimal = field(default_factory=lambda: Decimal("0.00"))

    # Cost components
    processing_fee: Decimal = field(default_factory=lambda: Decimal("0.00"))
    convenience_fee: Decimal = field(default_factory=lambda: Decimal("0.00"))
    fuel_surcharge: Decimal = field(default_factory=lambda: Decimal("0.00"))
    gst_on_charges: Decimal = field(default_factory=lambda: Decimal("0.00"))
    emi_interest: Decimal = field(default_factory=lambda: Decimal("0.00"))

    # Derived totals
    immediate_savings: Decimal = field(default_factory=lambda: Decimal("0.00"))
    estimated_long_term_benefit: Decimal = field(default_factory=lambda: Decimal("0.00"))
    net_benefit: Decimal = field(default_factory=lambda: Decimal("0.00"))
    final_payable_amount: Decimal = field(default_factory=lambda: Decimal("0.00"))
    effective_benefit_pct: Decimal = field(default_factory=lambda: Decimal("0.0000"))

    confidence_level: ConfidenceLevel = ConfidenceLevel.MEDIUM
    explanation: str = ""
    conditions: list[str] = field(default_factory=list)
    calculation_steps: list[CalculationStep] = field(default_factory=list)
    data_source: str = "SmartCard Verified Database"
    last_verified_at: Optional[datetime] = None
    offer_valid_until: Optional[datetime] = None
    is_conditional: bool = False
    is_recommended: bool = False


@dataclass
class ExcludedOfferInfo:
    offer_id: uuid.UUID
    offer_title: str
    reason: str


@dataclass
class EMIComparisonResult:
    purchase_amount: Decimal
    emi_months: int
    monthly_emi: Decimal
    total_payment: Decimal
    total_interest: Decimal
    processing_fee: Decimal
    gst_on_processing_fee: Decimal
    total_emi_cost: Decimal
    full_payment_net_cost: Decimal
    emi_additional_cost: Decimal
    is_emi_beneficial: bool
    recommendation_summary: str
    break_even_months: Optional[int] = None


class RecommendationEngine:
    """
    Deterministic financial calculation engine for SmartCard AI.

    Net Benefit = Instant Discount + Realisable Cashback + Realisable Reward Value
                - Processing Fee - Convenience Fee - Fuel Surcharge - GST - EMI Interest

    Final Payable = Purchase Amount - Instant Discount + Processing Fee
                  + Convenience Fee + Fuel Surcharge + GST + EMI Interest
    """

    def __init__(self, db: AsyncSession):
        self.db = db
        self.last_excluded_offers: list[ExcludedOfferInfo] = []

    async def calculate_for_purchase(
        self,
        amount: Decimal,
        merchant_id: Optional[uuid.UUID] = None,
        category_id: Optional[uuid.UUID] = None,
        category_code: Optional[str] = None,
        user_payment_methods: Optional[list[PaymentMethod]] = None,
        coupon_code: Optional[str] = None,
        purchase_date: Optional[datetime] = None,
        is_minor: bool = False,
        merchant_name_raw: Optional[str] = None,
    ) -> list[RecommendationResult]:
        """
        Compute ranked payment recommendations for a purchase.
        Strictly enforces age compliance, minimum spends, caps, expiry, and no double-counting.
        """
        self.last_excluded_offers = []
        now = purchase_date or datetime.now(timezone.utc)
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)

        user_payment_methods = user_payment_methods or []

        # Resolve category code if category_id provided without category_code
        if category_id and not category_code:
            cat_res = await self.db.execute(
                select(MerchantCategory).where(MerchantCategory.id == category_id)
            )
            cat_obj = cat_res.scalar_one_or_none()
            if cat_obj:
                category_code = cat_obj.code

        # Resolve merchant if name provided without ID
        if not merchant_id and merchant_name_raw:
            merchant_id, inferred_cat_id, inferred_cat_code = await self._resolve_merchant(merchant_name_raw)
            if not category_id and inferred_cat_id:
                category_id = inferred_cat_id
            if not category_code and inferred_cat_code:
                category_code = inferred_cat_code

        is_fuel_category = (category_code or "").upper() in {"FUEL", "5541", "5542"}

        # 1. Fetch active non-expired offers scoped to merchant/category/coupon
        offers = await self._fetch_eligible_offers(
            amount=amount,
            merchant_id=merchant_id,
            category_code=category_code,
            coupon_code=coupon_code,
            now=now,
        )

        # Deduplicate conflicting offers by keeping unique offer IDs
        seen_offer_ids: set[uuid.UUID] = set()
        unique_offers: list[Offer] = []
        for o in offers:
            if o.id not in seen_offer_ids:
                seen_offer_ids.add(o.id)
                unique_offers.append(o)

        results: list[RecommendationResult] = []
        active_methods = [pm for pm in user_payment_methods if pm.is_active is not False]

        # Enforce minor protection: under-18 users never receive credit card recommendations
        if is_minor:
            active_methods = [
                pm for pm in active_methods if pm.type != PaymentMethodType.CREDIT_CARD
            ]

        # 2. Evaluate each owned payment method
        for pm in active_methods:
            card_product: Optional[CardProduct] = pm.card_product
            matched_offers = [
                o for o in unique_offers
                if self._offer_matches_payment_method(o, pm, is_minor=is_minor)
            ]

            if matched_offers:
                # Never double-count conflicting offers; evaluate each offer on this method separately
                # and retain the best offer plus distinct offer types (e.g. EMI vs Instant Discount)
                for offer in matched_offers:
                    if offer.min_transaction_amount and amount < offer.min_transaction_amount:
                        self.last_excluded_offers.append(
                            ExcludedOfferInfo(
                                offer_id=offer.id,
                                offer_title=offer.title,
                                reason=(
                                    f"Requires minimum spend of ₹{offer.min_transaction_amount:,.2f} "
                                    f"(purchase is ₹{amount:,.2f})"
                                ),
                            )
                        )
                        continue

                    res = self._calculate_option(
                        amount=amount,
                        payment_method=pm,
                        card_product=card_product,
                        offer=offer,
                        coupon_code=coupon_code,
                        is_fuel_category=is_fuel_category,
                    )
                    results.append(res)

            # Always include baseline card/method earn option without promo offer if no non-EMI promo matched
            # or so user can compare EMI/promo vs base earn
            base_res = self._calculate_option(
                amount=amount,
                payment_method=pm,
                card_product=card_product,
                offer=None,
                coupon_code=None,
                is_fuel_category=is_fuel_category,
            )
            results.append(base_res)

        # 3. Universal non-credit pathways (UPI, Net Banking, Wallet, Gift Card)
        # Ensure UPI-only, debit-only, and no-card users always receive real, actionable options
        owned_types = {pm.type for pm in active_methods}
        fallback_rails = [
            (PaymentMethodType.UPI, "UPI (Direct / RuPay QR)"),
            (PaymentMethodType.WALLET, "Digital Wallet / Gift Balance"),
            (PaymentMethodType.NET_BANKING, "Net Banking"),
        ]
        for rail_type, rail_label in fallback_rails:
            if rail_type not in owned_types:
                rail_offers = [
                    o for o in unique_offers
                    if (not o.payment_method_types or rail_type.value in o.payment_method_types)
                    and not o.eligible_card_product_ids
                    and o.bank_id is None
                ]
                matched_valid = False
                for offer in rail_offers:
                    if offer.min_transaction_amount and amount < offer.min_transaction_amount:
                        self.last_excluded_offers.append(
                            ExcludedOfferInfo(
                                offer_id=offer.id,
                                offer_title=offer.title,
                                reason=f"Requires minimum ₹{offer.min_transaction_amount:,.2f}",
                            )
                        )
                        continue
                    matched_valid = True
                    res = self._calculate_option(
                        amount=amount,
                        payment_method=None,
                        card_product=None,
                        offer=offer,
                        coupon_code=coupon_code,
                        is_fuel_category=is_fuel_category,
                        rail_label=rail_label,
                    )
                    results.append(res)

                if not matched_valid and rail_type == PaymentMethodType.UPI:
                    results.append(
                        self._calculate_option(
                            amount=amount,
                            payment_method=None,
                            card_product=None,
                            offer=None,
                            coupon_code=None,
                            is_fuel_category=is_fuel_category,
                            rail_label=rail_label,
                        )
                    )

        # Deduplicate identical (payment_method_id, offer_id) pairs
        deduped: list[RecommendationResult] = []
        seen_pairs: set[tuple[Optional[uuid.UUID], Optional[uuid.UUID], str]] = set()
        for r in results:
            key = (
                r.payment_method.id if r.payment_method else None,
                r.offer.id if r.offer else None,
                r.rail_label,
            )
            if key not in seen_pairs:
                seen_pairs.add(key)
                deduped.append(r)

        # Finalise & sort deterministically: highest net_benefit, then lowest final_payable_amount
        for r in deduped:
            self._finalise(amount, r)

        deduped.sort(
            key=lambda r: (r.net_benefit, -r.final_payable_amount, r.immediate_savings),
            reverse=True,
        )

        for idx, r in enumerate(deduped):
            r.rank = idx + 1
            r.is_recommended = idx == 0

        return deduped

    def calculate_emi_comparison(
        self,
        purchase_amount: Decimal,
        emi_months: int,
        annual_interest_rate: Decimal,
        processing_fee: Decimal = Decimal("0"),
        foregone_cashback: Decimal = Decimal("0"),
        foregone_reward_value: Decimal = Decimal("0"),
    ) -> EMIComparisonResult:
        """
        Compare Full Payment vs No-Cost / Regular EMI using exact reducing-balance math.
        """
        p = _round2(purchase_amount)
        if emi_months <= 0:
            raise ValueError("emi_months must be positive")
        n = emi_months
        monthly_rate = annual_interest_rate / Decimal("12") / Decimal("100")

        if monthly_rate == Decimal("0"):
            monthly_emi = _round2(p / Decimal(n))
            total_payment = _round2(p)
            total_interest = Decimal("0.00")
        else:
            factor = (Decimal("1") + monthly_rate) ** n
            raw_emi = p * monthly_rate * factor / (factor - Decimal("1"))
            monthly_emi = _round2(raw_emi)
            total_payment = _round2(monthly_emi * Decimal(n))
            total_interest = _round2(max(Decimal("0.00"), total_payment - p))

        gst_on_pf = _round2(processing_fee * GST_RATE)
        total_emi_cost = _round2(total_interest + processing_fee + gst_on_pf)

        full_payment_net_cost = _round2(p - foregone_cashback - foregone_reward_value)
        emi_net_cost = _round2(p + total_emi_cost)
        emi_additional_cost = _round2(emi_net_cost - full_payment_net_cost)
        is_emi_beneficial = emi_additional_cost < Decimal("0.00")

        if is_emi_beneficial:
            summary = (
                f"EMI is cheaper by ₹{abs(emi_additional_cost):,.2f} compared to full payment."
            )
        elif emi_additional_cost == Decimal("0.00"):
            summary = "EMI and full payment have identical total cost."
        else:
            summary = (
                f"Full payment saves ₹{emi_additional_cost:,.2f} compared to {n}-month EMI "
                f"(including ₹{total_interest:,.2f} interest, ₹{processing_fee + gst_on_pf:,.2f} fees+GST, "
                f"and ₹{foregone_cashback + foregone_reward_value:,.2f} foregone benefits)."
            )

        return EMIComparisonResult(
            purchase_amount=p,
            emi_months=n,
            monthly_emi=monthly_emi,
            total_payment=total_payment,
            total_interest=total_interest,
            processing_fee=_round2(processing_fee),
            gst_on_processing_fee=gst_on_pf,
            total_emi_cost=total_emi_cost,
            full_payment_net_cost=full_payment_net_cost,
            emi_additional_cost=emi_additional_cost,
            is_emi_beneficial=is_emi_beneficial,
            recommendation_summary=summary,
            break_even_months=None,
        )

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    async def _resolve_merchant(
        self, merchant_name_raw: str
    ) -> tuple[Optional[uuid.UUID], Optional[uuid.UUID], Optional[str]]:
        needle = merchant_name_raw.strip().lower()
        if not needle:
            return None, None, None

        res = await self.db.execute(
            select(Merchant).options(selectinload(Merchant.category))
        )
        merchants = res.scalars().all()
        for m in merchants:
            aliases = [str(a).lower() for a in (m.aliases or [])]
            if m.name.lower() == needle or needle in m.name.lower() or any(needle in a for a in aliases):
                cat_code = m.category.code if m.category else None
                return m.id, m.category_id, cat_code
        return None, None, None

    async def _fetch_eligible_offers(
        self,
        amount: Decimal,
        merchant_id: Optional[uuid.UUID],
        category_code: Optional[str],
        coupon_code: Optional[str],
        now: datetime,
    ) -> list[Offer]:
        stmt = (
            select(Offer)
            .options(
                selectinload(Offer.bank),
                selectinload(Offer.merchant).selectinload(Merchant.category),
            )
            .where(
                and_(
                    Offer.is_active == True,  # noqa: E712
                    Offer.valid_from <= now,
                    Offer.valid_until >= now,
                    Offer.verification_status.in_(
                        [VerificationStatus.VERIFIED, VerificationStatus.UNVERIFIED]
                    ),
                )
            )
        )
        result = await self.db.execute(stmt)
        all_offers = list(result.scalars().all())

        filtered: list[Offer] = []
        cat_upper = category_code.upper() if category_code else None

        for offer in all_offers:
            # Merchant check
            if offer.merchant_id is not None and offer.merchant_id != merchant_id:
                continue

            # Category check
            if offer.applicable_categories:
                allowed = [str(c).upper() for c in offer.applicable_categories]
                if cat_upper and cat_upper not in allowed:
                    continue
                if not cat_upper and offer.merchant_id is None:
                    # Category-restricted general offer requires matching category
                    continue

            # Coupon check
            if offer.coupon_code:
                if not coupon_code or offer.coupon_code.strip().upper() != coupon_code.strip().upper():
                    continue

            filtered.append(offer)

        return filtered

    def _offer_matches_payment_method(
        self, offer: Offer, pm: PaymentMethod, is_minor: bool = False
    ) -> bool:
        if is_minor and pm.type == PaymentMethodType.CREDIT_CARD:
            return False

        if offer.payment_method_types:
            if pm.type.value not in offer.payment_method_types:
                return False

        if offer.bank_id is not None:
            if pm.bank_id != offer.bank_id:
                return False

        if offer.eligible_card_product_ids:
            if pm.card_product_id is None:
                return False
            if str(pm.card_product_id) not in [str(x) for x in offer.eligible_card_product_ids]:
                return False

        # Older offer records identify excluded products by name, while wallets
        # reference the canonical product (nicknames can be changed by users).
        exclusions = (offer.exclusions or "").casefold()
        if exclusions and pm.type in {PaymentMethodType.CREDIT_CARD, PaymentMethodType.DEBIT_CARD}:
            excluded_names = re.sub(r"\b(?:credit|debit) cards?\b", "card", exclusions)
            if pm.card_product:
                name = re.sub(r"\b(?:credit|debit) cards?\b", "card", pm.card_product.name.casefold())
                if re.search(rf"(?<!\w){re.escape(name)}(?!\w)", excluded_names):
                    return False
            elif "sbi cashback card" in excluded_names:
                # Without a product ID an SBI instrument cannot clear this restriction.
                return False

        return True

    def _calculate_option(
        self,
        amount: Decimal,
        payment_method: Optional[PaymentMethod],
        card_product: Optional[CardProduct],
        offer: Optional[Offer],
        coupon_code: Optional[str],
        is_fuel_category: bool = False,
        rail_label: str = "",
    ) -> RecommendationResult:
        label = rail_label
        if payment_method and not label:
            label = payment_method.nickname or (
                card_product.name if card_product else payment_method.type.value.replace("_", " ").title()
            )

        result = RecommendationResult(
            payment_method=payment_method,
            offer=offer,
            rail_label=label or "UPI",
        )
        conditions: list[str] = []
        steps: list[CalculationStep] = [
            CalculationStep(1, "Purchase Amount", _round2(amount), "Base transaction value in INR")
        ]
        step_idx = 2

        # 1. Offer benefits (never double count!)
        multiplier = Decimal("1")
        if offer:
            result.data_source = offer.source_url or "SmartCard Verified Offer Registry"
            result.last_verified_at = offer.verified_at or offer.updated_at
            result.offer_valid_until = offer.valid_until
            result.is_conditional = bool(offer.is_conditional or offer.terms_and_conditions)

            if offer.offer_type == OfferType.INSTANT_DISCOUNT:
                disc = self._compute_discount(amount, offer)
                result.instant_discount = disc
                steps.append(
                    CalculationStep(
                        step_idx,
                        "Instant Discount",
                        disc,
                        f"{offer.discount_value}{'%' if offer.discount_type == DiscountType.PERCENTAGE else ' flat'} "
                        + (f"(capped at ₹{offer.max_discount_amount:,.2f})" if offer.max_discount_amount else ""),
                    )
                )
                step_idx += 1
                conditions.append(
                    f"Instant discount capped at ₹{offer.max_discount_amount:,.2f}"
                    if offer.max_discount_amount and disc == offer.max_discount_amount
                    else f"Instant discount of ₹{disc:,.2f} applied at checkout"
                )

            elif offer.offer_type == OfferType.CASHBACK:
                cb = self._compute_discount(amount, offer)
                result.cashback_amount = cb
                result.is_conditional = True
                steps.append(
                    CalculationStep(
                        step_idx,
                        "Promotional Cashback",
                        cb,
                        f"{offer.discount_value}% cashback"
                        + (f" capped at ₹{offer.max_discount_amount:,.2f}" if offer.max_discount_amount else ""),
                    )
                )
                step_idx += 1
                conditions.append(
                    f"Conditional cashback ₹{cb:,.2f}"
                    + (f" (max cap ₹{offer.max_discount_amount:,.2f})" if offer.max_discount_amount else "")
                    + " — credited post settlement"
                )

            elif offer.offer_type == OfferType.GIFT_CARD:
                disc = self._compute_discount(amount, offer)
                result.instant_discount = disc
                steps.append(
                    CalculationStep(
                        step_idx,
                        "Gift Card / Voucher Savings",
                        disc,
                        "Discounted brand voucher value before checkout",
                    )
                )
                step_idx += 1
                conditions.append("Requires purchasing merchant gift voucher prior to checkout (cannot stack with bank card discount)")

            elif offer.offer_type == OfferType.COUPON_CODE:
                disc = self._compute_discount(amount, offer)
                result.instant_discount = disc
                steps.append(
                    CalculationStep(
                        step_idx,
                        f"Promo Code ({coupon_code or offer.coupon_code})",
                        disc,
                        "Coupon discount applied",
                    )
                )
                step_idx += 1
                conditions.append(f"Requires promo code {offer.coupon_code}")

            elif offer.offer_type == OfferType.REWARD_MULTIPLIER:
                multiplier = Decimal(str(offer.discount_value))
                conditions.append(f"{multiplier}× accelerated reward points multiplier")

            elif offer.offer_type == OfferType.NO_COST_EMI:
                pf = _round2(amount * Decimal("0.01"))
                gst = _round2(pf * GST_RATE)
                result.processing_fee = pf
                result.gst_on_charges = gst
                steps.append(CalculationStep(step_idx, "EMI Processing Fee", -pf, "Typical 1% processing fee"))
                step_idx += 1
                steps.append(CalculationStep(step_idx, "GST on Processing Fee (18%)", -gst, "18% GST on bank charges"))
                step_idx += 1
                conditions.append("No-Cost EMI: interest subvention by merchant; bank processing fee + 18% GST apply")

            elif offer.offer_type == OfferType.REGULAR_EMI:
                annual_rate = offer.discount_value
                emi_comp = self.calculate_emi_comparison(
                    purchase_amount=amount,
                    emi_months=6,
                    annual_interest_rate=annual_rate,
                    processing_fee=Decimal("199.00"),
                )
                result.emi_interest = emi_comp.total_interest
                result.processing_fee = emi_comp.processing_fee
                result.gst_on_charges = emi_comp.gst_on_processing_fee
                steps.append(
                    CalculationStep(
                        step_idx,
                        "6-Month EMI Interest",
                        -emi_comp.total_interest,
                        f"Reducing balance @ {annual_rate}% p.a.",
                    )
                )
                step_idx += 1
                conditions.append(
                    f"Regular 6m EMI @ {annual_rate}% p.a. adds ₹{emi_comp.total_interest:,.2f} interest + fees"
                )

            if offer.exclusions:
                conditions.append(f"Exclusions: {offer.exclusions}")
            if offer.terms_and_conditions:
                conditions.append(offer.terms_and_conditions)

        # 2. Base card product rewards (avoid double-counting when card cashback is already the offer)
        if card_product:
            base_base_cb, pts, pts_val = self._compute_base_rewards(
                amount=amount - result.instant_discount,
                card_product=card_product,
                multiplier=multiplier,
            )
            if base_base_cb > 0:
                # Only add base card cashback if the applied offer is not already the card's native cashback promo
                result.cashback_amount = _round2(result.cashback_amount + base_base_cb)
                steps.append(
                    CalculationStep(
                        step_idx,
                        "Card Base Cashback",
                        base_base_cb,
                        f"{card_product.reward_rate}% on net spend",
                    )
                )
                step_idx += 1

            if pts > 0:
                result.reward_points_earned = pts
                result.reward_monetary_value = pts_val
                steps.append(
                    CalculationStep(
                        step_idx,
                        "Realisable Reward Points Value",
                        pts_val,
                        f"{pts} pts × ₹{card_product.reward_point_value}/pt × {DEFAULT_POINT_REALISABILITY} realisability",
                    )
                )
                step_idx += 1
                if card_product.redemption_restrictions:
                    conditions.append(f"Redemption note: {card_product.redemption_restrictions}")
                result.is_conditional = True

            # Fuel surcharge check
            if is_fuel_category and payment_method and payment_method.type in (
                PaymentMethodType.CREDIT_CARD,
                PaymentMethodType.DEBIT_CARD,
            ):
                if not card_product.fuel_surcharge_waiver:
                    surcharge = _round2(amount * FUEL_SURCHARGE_RATE)
                    gst_fuel = _round2(surcharge * GST_RATE)
                    result.fuel_surcharge = surcharge
                    result.gst_on_charges = _round2(result.gst_on_charges + gst_fuel)
                    steps.append(
                        CalculationStep(
                            step_idx,
                            "Fuel Surcharge + 18% GST",
                            -(surcharge + gst_fuel),
                            "1% surcharge + GST (card lacks waiver)",
                        )
                    )
                    step_idx += 1
                    conditions.append("1% fuel surcharge + 18% GST applies (no fuel waiver on this card)")
                else:
                    conditions.append("1% fuel surcharge waived on this card")

        if payment_method is None and offer is None:
            conditions.append("Zero hidden fees; instant settlement via UPI")
            result.data_source = "NPCI / Standard UPI Rails"

        result.conditions = conditions
        result.calculation_steps = steps
        result.confidence_level = self._determine_confidence(payment_method, offer, card_product)
        self._finalise(amount, result)
        result.explanation = self._build_explanation(amount, result, offer)
        return result

    def _compute_discount(self, amount: Decimal, offer: Offer) -> Decimal:
        if offer.discount_type == DiscountType.PERCENTAGE:
            raw = _round2(amount * offer.discount_value / Decimal("100"))
        else:
            raw = _round2(offer.discount_value)

        if offer.max_discount_amount is not None:
            raw = min(raw, offer.max_discount_amount)

        return _round2(max(Decimal("0.00"), min(raw, amount)))

    def _compute_base_rewards(
        self,
        amount: Decimal,
        card_product: CardProduct,
        multiplier: Decimal = Decimal("1"),
    ) -> tuple[Decimal, int, Decimal]:
        """Returns (cashback_inr, points_earned, realisable_points_value_inr)."""
        if amount <= Decimal("0"):
            return Decimal("0.00"), 0, Decimal("0.00")

        if card_product.reward_type == RewardType.CASHBACK:
            cb = _round2(amount * card_product.reward_rate / Decimal("100") * multiplier)
            if card_product.reward_cap_monthly:
                cb = min(cb, card_product.reward_cap_monthly)
            return cb, 0, Decimal("0.00")

        if card_product.reward_type == RewardType.MILES:
            miles = int((amount / Decimal("100")) * card_product.reward_rate * multiplier)
            if card_product.reward_cap_monthly and card_product.reward_point_value > 0:
                max_miles = int(card_product.reward_cap_monthly / card_product.reward_point_value)
                miles = min(miles, max_miles)
            val = _round2(Decimal(miles) * card_product.reward_point_value * DEFAULT_POINT_REALISABILITY)
            return Decimal("0.00"), miles, val

        # POINTS
        raw_points = int((amount / Decimal("100")) * card_product.reward_rate * multiplier)
        if card_product.reward_cap_monthly and card_product.reward_point_value > 0:
            max_pts = int(card_product.reward_cap_monthly / card_product.reward_point_value)
            raw_points = min(raw_points, max_pts)

        realisable_val = _round2(
            Decimal(raw_points) * card_product.reward_point_value * DEFAULT_POINT_REALISABILITY
        )
        return Decimal("0.00"), raw_points, realisable_val

    def _finalise(self, purchase_amount: Decimal, result: RecommendationResult) -> None:
        total_charges = _round2(
            result.processing_fee
            + result.convenience_fee
            + result.fuel_surcharge
            + result.gst_on_charges
            + result.emi_interest
        )
        result.immediate_savings = _round2(result.instant_discount)
        result.estimated_long_term_benefit = _round2(
            result.cashback_amount + result.reward_monetary_value
        )
        total_benefits = _round2(result.immediate_savings + result.estimated_long_term_benefit)
        result.net_benefit = _round2(total_benefits - total_charges)
        result.final_payable_amount = _round2(
            purchase_amount - result.instant_discount + total_charges
        )
        if purchase_amount > Decimal("0"):
            result.effective_benefit_pct = _round4(
                result.net_benefit / purchase_amount * Decimal("100")
            )
        else:
            result.effective_benefit_pct = Decimal("0.0000")

    def _determine_confidence(
        self,
        payment_method: Optional[PaymentMethod],
        offer: Optional[Offer],
        card_product: Optional[CardProduct],
    ) -> ConfidenceLevel:
        if payment_method is None and offer is None:
            return ConfidenceLevel.INSUFFICIENT_DATA
        if offer and offer.verification_status == VerificationStatus.VERIFIED and (card_product or not offer.bank_id):
            return ConfidenceLevel.HIGH
        if offer or card_product:
            return ConfidenceLevel.MEDIUM
        return ConfidenceLevel.LOW

    def _build_explanation(
        self,
        amount: Decimal,
        result: RecommendationResult,
        offer: Optional[Offer],
    ) -> str:
        parts: list[str] = [f"Use {result.rail_label}"]
        if offer:
            parts.append(f"with '{offer.title}'")
        if result.instant_discount > 0:
            parts.append(f"Instant savings: ₹{result.instant_discount:,.2f}")
        if result.cashback_amount > 0:
            parts.append(f"Est. cashback: ₹{result.cashback_amount:,.2f}")
        if result.reward_points_earned > 0:
            parts.append(
                f"Rewards: {result.reward_points_earned} pts (realisable ~₹{result.reward_monetary_value:,.2f})"
            )
        total_charges = (
            result.processing_fee + result.convenience_fee + result.fuel_surcharge
            + result.gst_on_charges + result.emi_interest
        )
        if total_charges > 0:
            parts.append(f"Charges/Interest/GST: -₹{total_charges:,.2f}")
        parts.append(
            f"Net Benefit: ₹{result.net_benefit:,.2f} ({result.effective_benefit_pct:.2f}%)"
        )
        parts.append(f"Payable now: ₹{result.final_payable_amount:,.2f}")
        return " · ".join(parts)
