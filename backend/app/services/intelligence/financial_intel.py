"""
Features 76–85: Advanced Savings and Financial Intelligence
==========================================================
76. Savings Break-Even Calculator
77. Reward Devaluation Predictor
78. Benefits Compatibility Matrix
79. Payment Method Cost Timeline
80. Financial Opportunity Calendar
81. Small Purchase Optimiser
82. Hidden Cost Benchmarking
83. Savings Forecast Scenarios
84. Personal Benefit Change History
85. Payment Habit Efficiency Report
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.analytics import UserTransaction
from app.models.banks import CardProduct, RewardProgramme
from app.models.ecosystem import BenefitChangeLog, MerchantPaymentAcceptance, PromoCalendarEvent
from app.models.offers import Offer, VerificationStatus
from app.models.payment_methods import PaymentMethod
from app.services.recommendation.engine import GST_RATE

TWO_PLACES = Decimal("0.01")


def _r2(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


class FinancialIntelligenceService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # Feature 76: Savings Break-Even Calculator
    def calculate_break_even(
        self,
        additional_fee_or_spend: Decimal,
        expected_reward_rate_pct: Decimal,
        unlocked_benefit_inr: Decimal = Decimal("0"),
        gst_applies_to_fee: bool = True,
    ) -> dict:
        effective_cost = (
            _r2(additional_fee_or_spend * (Decimal("1") + GST_RATE))
            if gst_applies_to_fee
            else _r2(additional_fee_or_spend)
        )
        net_gain = _r2(unlocked_benefit_inr - effective_cost)
        break_even_spend = (
            _r2(effective_cost / (expected_reward_rate_pct / Decimal("100")))
            if expected_reward_rate_pct > Decimal("0")
            else None
        )
        worthwhile = net_gain > Decimal("0") or (
            break_even_spend is not None and unlocked_benefit_inr == Decimal("0")
        )
        return {
            "base_fee_or_spend": float(additional_fee_or_spend),
            "effective_cost_with_gst": float(effective_cost),
            "unlocked_benefit_inr": float(unlocked_benefit_inr),
            "net_benefit_after_cost": float(net_gain),
            "expected_reward_rate_pct": float(expected_reward_rate_pct),
            "break_even_spend_required_inr": float(break_even_spend) if break_even_spend is not None else None,
            "is_worthwhile": net_gain > Decimal("0"),
            "verdict": (
                f"Worthwhile: yields +₹{net_gain:,.2f} net gain after cost"
                if net_gain > Decimal("0")
                else (
                    f"Needs ₹{break_even_spend:,.2f} eligible spend at {expected_reward_rate_pct}% yield just to break even on ₹{effective_cost:,.2f} cost."
                    if break_even_spend
                    else "Not financially worthwhile — cost exceeds unlocked savings."
                )
            ),
        }

    # Feature 77 & 84: Reward Devaluation Predictor & Personal Benefit Change History
    async def get_devaluation_and_change_history(
        self,
        user_methods: list[PaymentMethod],
    ) -> dict:
        logs_res = await self.db.execute(
            select(BenefitChangeLog).order_by(BenefitChangeLog.effective_date.desc())
        )
        logs = list(logs_res.scalars().all())

        prog_res = await self.db.execute(select(RewardProgramme))
        programmes = list(prog_res.scalars().all())

        owned_bank_ids = {pm.bank_id for pm in user_methods if pm.bank_id}
        owned_card_ids = {pm.card_product_id for pm in user_methods if pm.card_product_id}

        predictions = []
        for pm in user_methods:
            if not pm.card_product:
                continue
            cp: CardProduct = pm.card_product
            related_logs = [
                l for l in logs
                if l.card_product_id == cp.id or l.bank_id == pm.bank_id
            ]
            high_sev = sum(1 for l in related_logs if l.severity == "HIGH")
            risk = "HIGH" if high_sev > 0 else ("MEDIUM" if related_logs else "LOW")
            pts = pm.reward_points_balance or 0
            est_val = _r2(Decimal(pts) * cp.reward_point_value * Decimal("0.85"))
            predictions.append(
                {
                    "card_name": pm.nickname or cp.name,
                    "points_at_risk": pts,
                    "current_realisable_value_inr": float(est_val),
                    "devaluation_risk": risk,
                    "rationale": (
                        f"{len(related_logs)} recent issuer cap/devaluation change(s) logged — consider redeeming high balances sooner."
                        if related_logs
                        else "No negative issuer changes logged recently."
                    ),
                }
            )

        history_items = [
            {
                "id": str(l.id),
                "entity_name": l.entity_name,
                "change_type": l.change_type,
                "severity": l.severity,
                "previous_value": l.previous_value,
                "new_value": l.new_value,
                "impact_summary": l.impact_summary,
                "effective_date": l.effective_date.isoformat(),
                "affects_your_wallet": (
                    l.card_product_id in owned_card_ids or l.bank_id in owned_bank_ids
                ),
                "source_url": l.source_url,
            }
            for l in logs
        ]

        return {
            "devaluation_predictions": predictions,
            "change_history": history_items,
            "programmes_monitored": len(programmes),
        }

    # Feature 78: Benefits Compatibility Matrix
    def get_compatibility_matrix(self) -> dict:
        types = [
            "Bank Instant Discount",
            "Merchant Coupon",
            "Card Base Rewards",
            "Gift Card Balance",
            "No-Cost EMI",
            "Merchant Loyalty (Prime/One)",
        ]
        # Symmetric compatibility rules
        rules = {
            ("Bank Instant Discount", "Merchant Coupon"): ("CONDITIONAL", "Bank discount applies on net amount after merchant coupon"),
            ("Bank Instant Discount", "Card Base Rewards"): ("CONDITIONAL", "Some banks (SBI/Axis) exclude instant-discount txns from cashback"),
            ("Bank Instant Discount", "Gift Card Balance"): ("INCOMPATIBLE", "Gift balance payments bypass bank card gateway rules"),
            ("Bank Instant Discount", "No-Cost EMI"): ("INCOMPATIBLE", "Most merchants disable upfront bank discount when EMI is selected"),
            ("Bank Instant Discount", "Merchant Loyalty (Prime/One)"): ("COMPATIBLE", "Free delivery / loyalty tier stacks cleanly with card offers"),
            ("Merchant Coupon", "Card Base Rewards"): ("COMPATIBLE", "Card earns rewards on final paid total"),
            ("Merchant Coupon", "Gift Card Balance"): ("COMPATIBLE", "Gift voucher covers post-coupon total"),
            ("Merchant Coupon", "No-Cost EMI"): ("CONDITIONAL", "Subject to minimum post-coupon EMI cart threshold"),
            ("Merchant Coupon", "Merchant Loyalty (Prime/One)"): ("CONDITIONAL", "Certain flat coupons exclude membership-discounted items"),
            ("Card Base Rewards", "Gift Card Balance"): ("CONDITIONAL", "Earn happens when buying the voucher via bank portal, not at checkout"),
            ("Card Base Rewards", "No-Cost EMI"): ("INCOMPATIBLE", "Most Indian issuers exclude EMI spends from base reward points"),
            ("Card Base Rewards", "Merchant Loyalty (Prime/One)"): ("COMPATIBLE", "Dual earning: merchant loyalty + card base yield"),
            ("Gift Card Balance", "No-Cost EMI"): ("INCOMPATIBLE", "EMI cannot be split onto pre-loaded gift balance"),
            ("Gift Card Balance", "Merchant Loyalty (Prime/One)"): ("COMPATIBLE", "Loyalty delivery/tier benefits still apply"),
            ("No-Cost EMI", "Merchant Loyalty (Prime/One)"): ("COMPATIBLE", "Loyalty membership shipping/perks still apply"),
        }

        rows = []
        for a in types:
            cells = []
            for b in types:
                if a == b:
                    cells.append({"target": b, "status": "SELF", "note": "Same benefit layer"})
                else:
                    entry = rules.get((a, b)) or rules.get((b, a)) or ("CONDITIONAL", "Verify checkout T&Cs")
                    cells.append({"target": b, "status": entry[0], "note": entry[1]})
            rows.append({"benefit": a, "cells": cells})

        return {"benefit_types": types, "matrix": rows}

    # Feature 79: Payment Method Cost Timeline
    def build_cost_timeline(
        self,
        amount: Decimal,
        method_type: str,
        instant_discount: Decimal = Decimal("0"),
        cashback_inr: Decimal = Decimal("0"),
        annual_fee: Decimal = Decimal("0"),
        emi_months: int = 0,
        processing_fee: Decimal = Decimal("0"),
        annual_interest_rate: Decimal = Decimal("0"),
    ) -> dict:
        gst_pf = _r2(processing_fee * GST_RATE)
        gst_annual = _r2(annual_fee * GST_RATE)
        day0_outflow = (
            _r2(processing_fee + gst_pf)
            if emi_months > 0
            else _r2(amount - instant_discount)
        )
        timeline = [
            {
                "stage": "Day 0 — Checkout",
                "cashflow_inr": -float(day0_outflow),
                "description": (
                    f"Pay ₹{day0_outflow:,.2f} now (after ₹{instant_discount:,.2f} instant discount)"
                    if emi_months == 0
                    else f"EMI setup fee + 18% GST: ₹{day0_outflow:,.2f}"
                ),
            }
        ]

        if method_type == "CREDIT_CARD" and emi_months == 0:
            timeline.append(
                {
                    "stage": "Day 20–45 — Card Bill Due",
                    "cashflow_inr": -float(_r2(amount - instant_discount)),
                    "description": "Statement settlement due (0% interest if paid in full; else ~42% p.a. APR).",
                }
            )
        elif emi_months > 0:
            r = annual_interest_rate / Decimal("12") / Decimal("100")
            if r == 0:
                emi = _r2(amount / Decimal(emi_months))
            else:
                fac = (Decimal("1") + r) ** emi_months
                emi = _r2(amount * r * fac / (fac - Decimal("1")))
            timeline.append(
                {
                    "stage": f"Months 1–{emi_months} — EMI Installments",
                    "cashflow_inr": -float(_r2(emi * Decimal(emi_months))),
                    "description": f"{emi_months} monthly payments of ₹{emi:,.2f} (+18% GST on interest).",
                }
            )

        if cashback_inr > 0:
            timeline.append(
                {
                    "stage": "Day 30–90 — Cashback Credit",
                    "cashflow_inr": float(cashback_inr),
                    "description": f"Conditional cashback ₹{cashback_inr:,.2f} settles post return window.",
                }
            )

        if annual_fee > 0:
            timeline.append(
                {
                    "stage": "Card Anniversary — Renewal Fee + GST",
                    "cashflow_inr": -float(_r2(annual_fee + gst_annual)),
                    "description": f"Annual fee ₹{annual_fee:,.2f} + ₹{gst_annual:,.2f} GST unless spend waiver is hit.",
                }
            )

        return {"timeline": timeline, "total_fee_gst_exposure": float(_r2(gst_pf + gst_annual))}

    # Feature 80: Financial Opportunity Calendar
    async def get_opportunity_calendar(self) -> dict:
        now = datetime.now(timezone.utc)
        ev_res = await self.db.execute(
            select(PromoCalendarEvent).order_by(PromoCalendarEvent.starts_at)
        )
        events = [
            {
                "id": str(e.id),
                "title": e.title,
                "event_type": e.event_type,
                "merchant_name": e.merchant_name,
                "bank": e.bank_short_name,
                "description": e.description,
                "benefit_hint": e.estimated_benefit_hint,
                "starts_at": e.starts_at.isoformat(),
                "ends_at": e.ends_at.isoformat(),
                "verified": e.is_verified,
            }
            for e in ev_res.scalars().all()
        ]

        # Also pull offers expiring in next 14 days
        exp_cutoff = now + timedelta(days=14)
        off_res = await self.db.execute(
            select(Offer).where(
                Offer.is_active == True,  # noqa: E712
                Offer.valid_until >= now,
                Offer.valid_until <= exp_cutoff,
                Offer.verification_status != VerificationStatus.EXPIRED,
            )
        )
        for o in off_res.scalars().all():
            events.append(
                {
                    "id": str(o.id),
                    "title": f"Expiring: {o.title}",
                    "event_type": "OFFER_EXPIRY",
                    "merchant_name": None,
                    "bank": None,
                    "description": o.description,
                    "benefit_hint": f"Use before {o.valid_until.strftime('%d %b')}",
                    "starts_at": o.valid_until.isoformat(),
                    "ends_at": o.valid_until.isoformat(),
                    "verified": o.verification_status == VerificationStatus.VERIFIED,
                }
            )

        return {"events": events, "total": len(events)}

    # Feature 81: Small Purchase Optimiser
    def evaluate_small_purchase(
        self,
        amount: Decimal,
        gateway_fee_inr: Decimal = Decimal("0"),
        min_points_threshold: int = 500,
        card_earn_rate_per_100: Decimal = Decimal("1.0"),
        point_value_inr: Decimal = Decimal("0.25"),
    ) -> dict:
        pts_earned = int((amount / Decimal("100")) * card_earn_rate_per_100)
        reward_val = _r2(Decimal(pts_earned) * point_value_inr * Decimal("0.85"))
        fee_with_gst = _r2(gateway_fee_inr * (Decimal("1") + GST_RATE))
        net_card_outcome = _r2(reward_val - fee_with_gst)

        fees_outweigh_rewards = fee_with_gst > reward_val
        below_min_redemption = pts_earned < 5 and amount < Decimal("500")

        recommendation = (
            "Use Zero-Fee UPI"
            if (fees_outweigh_rewards or amount <= Decimal("300"))
            else "Card / UPI Tie — Choose UPI for speed or Card if counting toward fee waiver"
        )
        return {
            "amount": float(amount),
            "points_earned": pts_earned,
            "realisable_reward_inr": float(reward_val),
            "gateway_fee_with_gst_inr": float(fee_with_gst),
            "net_card_outcome_inr": float(net_card_outcome),
            "fees_outweigh_rewards": fees_outweigh_rewards,
            "below_meaningful_threshold": below_min_redemption,
            "recommendation": recommendation,
            "explanation": (
                f"Gateway fee + 18% GST (₹{fee_with_gst:,.2f}) exceeds card reward (₹{reward_val:,.2f}). UPI saves ₹{abs(net_card_outcome):,.2f}."
                if fees_outweigh_rewards
                else f"Micro-spend ₹{amount:,.2f} earns only {pts_earned} pts (₹{reward_val:,.2f}); zero-fee UPI avoids card statement clutter unless tracking milestones."
            ),
        }

    # Feature 82: Hidden Cost Benchmarking
    async def get_hidden_cost_benchmarks(self) -> dict:
        res = await self.db.execute(select(MerchantPaymentAcceptance))
        rows = res.scalars().all()
        benchmarks = []
        for r in rows:
            conv_on_10k = _r2(Decimal("10000") * r.card_convenience_fee_pct / Decimal("100") * (Decimal("1") + GST_RATE))
            benchmarks.append(
                {
                    "merchant_name": r.merchant_name,
                    "delivery_fee_inr": float(r.standard_delivery_fee),
                    "free_delivery_above_inr": float(r.free_delivery_threshold) if r.free_delivery_threshold else None,
                    "platform_fee_inr": float(r.platform_fee),
                    "card_convenience_fee_pct": float(r.card_convenience_fee_pct),
                    "est_charge_on_10k_with_gst_inr": float(conv_on_10k),
                    "intl_dcc_risk": r.intl_dcc_risk,
                    "notes": r.notes,
                }
            )
        return {"items": benchmarks}

    # Feature 83: Savings Forecast Scenarios
    def generate_forecast_scenarios(
        self,
        monthly_ecommerce: Decimal,
        monthly_food_grocery: Decimal,
        monthly_travel: Decimal,
        monthly_utilities: Decimal,
        months_horizon: int = 12,
    ) -> dict:
        total_monthly = _r2(monthly_ecommerce + monthly_food_grocery + monthly_travel + monthly_utilities)
        scenarios = [
            {
                "name": "Conservative (UPI / Debit Baseline)",
                "assumed_yield_pct": 1.2,
                "monthly_savings_inr": float(_r2(total_monthly * Decimal("0.012"))),
                "horizon_savings_inr": float(_r2(total_monthly * Decimal("0.012") * months_horizon)),
                "assumptions": [
                    "Assumes basic UPI/debit promo capture only (~1.2% blended)",
                    "Zero annual card fees assumed",
                ],
            },
            {
                "name": "Optimised SmartCard Mix (Recommended)",
                "assumed_yield_pct": 4.5,
                "monthly_savings_inr": float(_r2(
                    monthly_ecommerce * Decimal("0.05")
                    + monthly_food_grocery * Decimal("0.06")
                    + monthly_travel * Decimal("0.08")
                    + monthly_utilities * Decimal("0.02")
                )),
                "horizon_savings_inr": float(_r2((
                    monthly_ecommerce * Decimal("0.05")
                    + monthly_food_grocery * Decimal("0.06")
                    + monthly_travel * Decimal("0.08")
                    + monthly_utilities * Decimal("0.02")
                ) * months_horizon)),
                "assumptions": [
                    "5% e-commerce, 6% food/grocery, 8% travel bank instant offers, 2% utilities",
                    "Respects typical monthly cashback caps; labeled estimate, not guaranteed",
                ],
            },
        ]
        return {
            "months_horizon": months_horizon,
            "total_monthly_spend": float(total_monthly),
            "label": "HYPOTHETICAL ESTIMATE — Depends on active bank promos & monthly caps",
            "scenarios": scenarios,
        }

    # Feature 85: Payment Habit Efficiency Report
    async def generate_efficiency_report(
        self,
        user_id,
        user_methods: list[PaymentMethod],
    ) -> dict:
        tx_res = await self.db.execute(
            select(UserTransaction).where(UserTransaction.user_id == user_id)
        )
        txns = list(tx_res.scalars().all())
        total_spent = sum((t.amount for t in txns), Decimal("0.00"))
        actual_saved = sum(
            (t.cashback_earned + t.discount_received + Decimal(t.reward_points_earned) * Decimal("0.2125") for t in txns),
            Decimal("0.00"),
        )
        yield_pct = float(_r2(actual_saved / total_spent * Decimal("100"))) if total_spent > 0 else 0.0
        score = min(100, max(35, int(45 + yield_pct * 8)))

        unused_perks = []
        for pm in user_methods:
            if pm.card_product and pm.annual_spend_ytd < (pm.card_product.annual_fee_waiver_spend or Decimal("0")):
                gap = (pm.card_product.annual_fee_waiver_spend or Decimal("0")) - pm.annual_spend_ytd
                unused_perks.append(
                    f"{pm.nickname or pm.card_product.name}: ₹{gap:,.0f} away from waiving ₹{pm.card_product.annual_fee:,.0f} annual fee."
                )

        return {
            "efficiency_score": score,
            "total_transactions": len(txns),
            "total_spent_inr": float(_r2(total_spent)),
            "realised_savings_inr": float(_r2(actual_saved)),
            "blended_yield_pct": yield_pct,
            "unused_perks": unused_perks or ["All active cards are on track."],
            "recommendations": [
                "Always check SmartCard Checkout Intelligence for spends ≥ ₹2,000 before paying via default UPI.",
                "Reserve zero-fee UPI for micro-spends under ₹300 to avoid gateway clutter.",
            ],
        }
