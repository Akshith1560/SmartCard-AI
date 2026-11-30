"""
Features 86–91: Shopping and Merchant Intelligence
=================================================
86. Merchant Checkout Simulator
87. Delivery Cost Intelligence
88. Receipt-to-Offer Reconciliation
89. Refund Impact Calculator
90. Cart Threshold Intelligence
91. Loyalty Programme Overlap Detector
"""
from __future__ import annotations

import re
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ecosystem import LoyaltyProgramme, MerchantPaymentAcceptance, ReceiptReconciliation
from app.models.offers import Offer, VerificationStatus
from app.models.payment_methods import PaymentMethod
from app.services.recommendation.engine import GST_RATE, RecommendationEngine

TWO_PLACES = Decimal("0.01")


def _r2(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


class ShoppingIntelligenceService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.rec_engine = RecommendationEngine(db)

    # Feature 86 & 87 & 90: Merchant Checkout Simulator, Delivery Cost & Cart Threshold Intel
    async def simulate_checkout(
        self,
        merchant_name: str,
        cart_subtotal: Decimal,
        category: Optional[str],
        user_methods: list[PaymentMethod],
        has_merchant_membership: bool = False,
        coupon_code: Optional[str] = None,
    ) -> dict:
        res = await self.db.execute(select(MerchantPaymentAcceptance))
        acc_rows = res.scalars().all()
        acc = next(
            (r for r in acc_rows if merchant_name.lower() in r.merchant_name.lower() or r.merchant_name.lower() in merchant_name.lower()),
            None,
        )

        delivery_fee = Decimal("0.00")
        platform_fee = Decimal("0.00")
        free_threshold = None
        membership_only_waiver = False
        if acc:
            platform_fee = acc.platform_fee
            free_threshold = acc.free_delivery_threshold
            notes_lower = (acc.notes or "").lower()
            membership_only_waiver = "waives delivery" in notes_lower or "swiggy one" in notes_lower or "zomato gold" in notes_lower
            if acc.standard_delivery_fee > 0:
                if membership_only_waiver:
                    if not has_merchant_membership or (free_threshold and cart_subtotal < free_threshold):
                        delivery_fee = acc.standard_delivery_fee
                elif not has_merchant_membership:
                    if not free_threshold or cart_subtotal < free_threshold:
                        delivery_fee = acc.standard_delivery_fee

        gross_checkout = _r2(cart_subtotal + delivery_fee + platform_fee)
        recs = await self.rec_engine.calculate_for_purchase(
            amount=gross_checkout,
            category_code=category,
            user_payment_methods=user_methods,
            coupon_code=coupon_code,
            merchant_name_raw=merchant_name,
        )
        best = recs[0] if recs else None

        # Feature 90: Cart Threshold Intelligence (check offers just above cart_subtotal)
        off_res = await self.db.execute(
            select(Offer).where(
                Offer.is_active == True,  # noqa: E712
                Offer.verification_status != VerificationStatus.EXPIRED,
                Offer.min_transaction_amount.is_not(None),
            )
        )
        threshold_tips = []
        for o in off_res.scalars().all():
            if o.min_transaction_amount and cart_subtotal < o.min_transaction_amount:
                gap = _r2(o.min_transaction_amount - cart_subtotal)
                if gap <= Decimal("2000"):
                    unlocked = (
                        _r2(o.min_transaction_amount * o.discount_value / Decimal("100"))
                        if o.discount_type.value == "PERCENTAGE"
                        else o.discount_value
                    )
                    if o.max_discount_amount:
                        unlocked = min(unlocked, o.max_discount_amount)
                    net_delta = _r2(unlocked - gap)
                    threshold_tips.append(
                        {
                            "offer_title": o.title,
                            "min_spend_required": float(o.min_transaction_amount),
                            "extra_spend_needed": float(gap),
                            "benefit_unlocked": float(unlocked),
                            "net_gain_if_buying_needed_item": float(net_delta),
                            "recommendation": (
                                f"Add ₹{gap:,.2f} only if you genuinely need it — unlocks ₹{unlocked:,.2f} benefit."
                                if unlocked > gap * Decimal("0.2")
                                else f"Do NOT pad cart by ₹{gap:,.2f} just to unlock ₹{unlocked:,.2f}."
                            ),
                        }
                    )

        # Feature 87: Delivery comparison
        if acc and acc.standard_delivery_fee > 0:
            if has_merchant_membership and delivery_fee == Decimal("0.00"):
                delivery_note = "Membership waives standard delivery fee."
            elif membership_only_waiver and free_threshold:
                delivery_note = (
                    f"Add ₹{free_threshold - cart_subtotal:,.0f} to reach membership free delivery (₹{free_threshold:,.0f})."
                    if has_merchant_membership
                    else f"Standard delivery ₹{acc.standard_delivery_fee:,.0f} applies; membership pass waives above ₹{free_threshold:,.0f}."
                )
            elif free_threshold:
                delivery_note = f"Free delivery unlocks at ₹{free_threshold:,.0f}; membership pass saves ₹{acc.standard_delivery_fee:,.0f}/order."
            else:
                delivery_note = f"Standard delivery ₹{acc.standard_delivery_fee:,.0f} applies."
        else:
            delivery_note = "Zero standard delivery fee at this merchant."

        delivery_comparison = {
            "current_delivery_fee": float(delivery_fee),
            "platform_fee": float(platform_fee),
            "free_delivery_threshold": float(free_threshold) if free_threshold else None,
            "membership_waiver_saving": float(acc.standard_delivery_fee) if acc and acc.standard_delivery_fee > 0 else 0.0,
            "delivery_note": delivery_note,
        }

        return {
            "merchant_name": acc.merchant_name if acc else merchant_name,
            "cart_subtotal": float(cart_subtotal),
            "delivery_fee": float(delivery_fee),
            "platform_fee": float(platform_fee),
            "gross_checkout_total": float(gross_checkout),
            "recommended_payment": {
                "rail_label": best.rail_label if best else "UPI",
                "instant_discount": float(best.instant_discount) if best else 0.0,
                "cashback_and_rewards": float(best.estimated_long_term_benefit) if best else 0.0,
                "final_payable": float(best.final_payable_amount) if best else float(gross_checkout),
                "net_benefit": float(best.net_benefit) if best else 0.0,
            },
            "delivery_intelligence": delivery_comparison,
            "cart_threshold_opportunities": threshold_tips[:3],
        }

    # Feature 88: Receipt-to-Offer Reconciliation
    async def reconcile_receipt(
        self,
        user_id,
        merchant_name: str,
        payment_method_label: str,
        purchase_amount: Decimal,
        actual_discount_or_cashback: Decimal,
        raw_receipt_text: Optional[str],
        user_methods: list[PaymentMethod],
    ) -> dict:
        # Also parse discount/amount hints from raw receipt text if supplied
        parsed_notes = []
        if raw_receipt_text:
            disc_m = re.search(r"(?:discount|saved|cashback)\D{0,10}(?:₹|rs\.?)\s*(\d+(?:\.\d{1,2})?)", raw_receipt_text.lower())
            if disc_m:
                parsed_notes.append(f"Detected discount figure ₹{disc_m.group(1)} in receipt text.")

        recs = await self.rec_engine.calculate_for_purchase(
            amount=purchase_amount,
            user_payment_methods=user_methods,
            merchant_name_raw=merchant_name,
        )
        best = recs[0] if recs else None
        expected = best.net_benefit if best else Decimal("0.00")
        discrepancy = _r2(max(Decimal("0.00"), expected - actual_discount_or_cashback))

        status = (
            "MATCHED"
            if discrepancy <= Decimal("5.00")
            else ("SHORTFALL" if discrepancy > Decimal("25.00") else "REVIEW_NEEDED")
        )
        findings = parsed_notes + [
            f"Expected best eligible benefit: ₹{expected:,.2f} ({best.rail_label if best else 'N/A'})",
            f"Actual benefit applied on receipt: ₹{actual_discount_or_cashback:,.2f}",
        ]
        if discrepancy > Decimal("5.00"):
            findings.append(
                f"Potential shortfall of ₹{discrepancy:,.2f} — check if wrong payment rail was used or if post-settlement cashback (30–90 days) is still pending."
            )

        rec_row = ReceiptReconciliation(
            user_id=user_id,
            merchant_name=merchant_name,
            payment_method_label=payment_method_label,
            purchase_amount=purchase_amount,
            expected_benefit=expected,
            actual_benefit_applied=actual_discount_or_cashback,
            discrepancy_amount=discrepancy,
            status=status,
            raw_receipt_excerpt=(raw_receipt_text or "")[:1000],
            findings=findings,
        )
        self.db.add(rec_row)
        await self.db.flush()

        return {
            "id": str(rec_row.id),
            "status": status,
            "merchant_name": merchant_name,
            "purchase_amount": float(purchase_amount),
            "expected_benefit": float(expected),
            "actual_benefit_applied": float(actual_discount_or_cashback),
            "discrepancy_amount": float(discrepancy),
            "findings": findings,
        }

    # Feature 89: Refund Impact Calculator
    def calculate_refund_impact(
        self,
        original_amount: Decimal,
        refund_amount: Decimal,
        original_discount_received: Decimal,
        original_cashback_earned: Decimal,
        original_points_earned: int,
        point_value_inr: Decimal,
        min_offer_threshold: Optional[Decimal] = None,
        non_refundable_fee: Decimal = Decimal("0.00"),
    ) -> dict:
        refund_amount = min(refund_amount, original_amount)
        remaining_spend = _r2(original_amount - refund_amount)
        ratio = refund_amount / original_amount if original_amount > 0 else Decimal("1")

        threshold_broken = (
            min_offer_threshold is not None
            and remaining_spend > Decimal("0")
            and remaining_spend < min_offer_threshold
        )

        if remaining_spend == Decimal("0") or threshold_broken:
            discount_clawback = _r2(original_discount_received)
            cashback_clawback = _r2(original_cashback_earned)
            points_clawback = original_points_earned
        else:
            discount_clawback = _r2(original_discount_received * ratio)
            cashback_clawback = _r2(original_cashback_earned * ratio)
            points_clawback = int(Decimal(original_points_earned) * ratio)

        points_val_clawback = _r2(Decimal(points_clawback) * point_value_inr * Decimal("0.85"))
        net_cash_refunded = _r2(max(Decimal("0.00"), refund_amount - discount_clawback - non_refundable_fee))

        return {
            "original_amount": float(original_amount),
            "refund_amount": float(refund_amount),
            "remaining_kept_spend": float(remaining_spend),
            "threshold_broken": threshold_broken,
            "discount_clawback_inr": float(discount_clawback),
            "cashback_reversal_inr": float(cashback_clawback),
            "reward_points_reversed": points_clawback,
            "reward_value_reversed_inr": float(points_val_clawback),
            "non_refundable_fee_lost_inr": float(_r2(non_refundable_fee)),
            "expected_net_refund_to_source_inr": float(net_cash_refunded),
            "explanation": (
                f"Remaining spend ₹{remaining_spend:,.2f} drops below ₹{min_offer_threshold:,.2f} offer minimum — full offer discount/cashback reverses!"
                if threshold_broken
                else f"Proportional reversal: ₹{discount_clawback + cashback_clawback:,.2f} benefits + {points_clawback} pts reversed; ₹{net_cash_refunded:,.2f} refunded."
            ),
        }

    # Feature 91: Loyalty Programme Overlap Detector
    async def detect_loyalty_overlaps(self, user_memberships: list[str]) -> dict:
        res = await self.db.execute(select(LoyaltyProgramme))
        programmes = list(res.scalars().all())
        owned_set = {m.lower() for m in user_memberships}

        items = []
        for p in programmes:
            items.append(
                {
                    "id": str(p.id),
                    "name": p.name,
                    "merchant_name": p.merchant_name,
                    "category": p.category,
                    "annual_cost_inr": float(p.annual_cost_inr),
                    "earn_rate_pct": float(p.earn_rate_pct),
                    "delivery_waiver": p.delivery_waiver,
                    "compatible_with_bank_offers": p.compatible_with_bank_offers,
                    "overlap_notes": p.overlap_notes,
                    "user_enrolled": p.name.lower() in owned_set,
                    "key_perks": p.key_perks,
                }
            )
        return {"programmes": items, "enrolled_count": sum(1 for i in items if i["user_enrolled"])}
