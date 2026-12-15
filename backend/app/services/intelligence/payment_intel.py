"""
Features 71–75: Next-Generation Payment Intelligence
===================================================
71. Checkout Intelligence
72. Payment Acceptance Predictor
73. Payment Failure Recovery Assistant
74. Offer Stacking Intelligence
75. Currency Conversion Trap Detector
"""
from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ecosystem import MerchantPaymentAcceptance
from app.models.offers import OfferType
from app.models.payment_methods import PaymentMethod
from app.services.recommendation.engine import GST_RATE, RecommendationEngine

TWO_PLACES = Decimal("0.01")


def _r2(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


FX_MARKUP_BY_CURRENCY = {
    "USD": Decimal("84.50"),
    "EUR": Decimal("91.20"),
    "GBP": Decimal("107.10"),
    "AED": Decimal("23.00"),
    "SGD": Decimal("63.10"),
    "THB": Decimal("2.45"),
}


class PaymentIntelligenceService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.rec_engine = RecommendationEngine(db)

    # Feature 72: Payment Acceptance Predictor
    async def predict_acceptance(
        self,
        merchant_name: str,
        user_methods: list[PaymentMethod],
    ) -> dict:
        needle = merchant_name.strip().lower()
        res = await self.db.execute(select(MerchantPaymentAcceptance))
        rows = res.scalars().all()
        record: Optional[MerchantPaymentAcceptance] = None
        for r in rows:
            if needle == r.merchant_name.lower() or needle in r.merchant_name.lower() or r.merchant_name.lower() in needle:
                record = r
                break

        if not record:
            rails = {
                "UPI": True,
                "RUPAY_UPI": True,
                "VISA": True,
                "MASTERCARD": True,
                "AMEX": False,
                "DINERS": False,
                "NET_BANKING": True,
                "WALLETS": True,
                "EMI": False,
                "SPLIT_TENDER": False,
            }
            confidence = "ESTIMATED"
            notes = "No verified merchant acceptance profile found; conservative India retail defaults shown (Amex/Diners unconfirmed)."
            source_url = None
            verified_at = None
        else:
            rails = {
                "UPI": record.accepts_upi,
                "RUPAY_UPI": record.accepts_rupay_upi,
                "VISA": record.accepts_visa,
                "MASTERCARD": record.accepts_mastercard,
                "AMEX": record.accepts_amex,
                "DINERS": record.accepts_diners,
                "NET_BANKING": record.accepts_net_banking,
                "WALLETS": record.accepts_wallets,
                "EMI": record.accepts_emi,
                "SPLIT_TENDER": record.supports_split_tender,
            }
            confidence = "VERIFIED"
            notes = record.notes or "Verified merchant acceptance profile."
            source_url = record.source_url
            verified_at = record.verified_at.isoformat()

        wallet_compatibility = []
        for pm in user_methods:
            if not pm.is_active:
                continue
            accepted = True
            reason = "Supported at merchant checkout"
            if pm.type.value == "UPI":
                accepted = rails["UPI"]
            elif pm.type.value == "NET_BANKING":
                accepted = rails["NET_BANKING"]
            elif pm.type.value == "WALLET":
                accepted = rails["WALLETS"]
            elif pm.network:
                net_key = pm.network.value
                accepted = rails.get(net_key, True)
                if not accepted:
                    reason = f"{net_key} network not confirmed/accepted at {merchant_name}"
            wallet_compatibility.append(
                {
                    "payment_method_id": str(pm.id),
                    "nickname": pm.nickname or pm.type.value,
                    "type": pm.type.value,
                    "network": pm.network.value if pm.network else None,
                    "accepted": accepted,
                    "confidence": confidence,
                    "reason": reason,
                }
            )

        return {
            "merchant_name": record.merchant_name if record else merchant_name,
            "confidence": confidence,
            "rails": rails,
            "convenience_fee_pct": float(record.card_convenience_fee_pct) if record else 0.0,
            "intl_dcc_risk": record.intl_dcc_risk if record else False,
            "notes": notes,
            "source_url": source_url,
            "verified_at": verified_at,
            "wallet_compatibility": wallet_compatibility,
        }

    # Feature 71 + 74: Checkout Intelligence & Offer Stacking Intelligence
    async def analyze_checkout_and_stacking(
        self,
        amount: Decimal,
        merchant_name: str,
        category: Optional[str],
        user_methods: list[PaymentMethod],
        coupon_code: Optional[str] = None,
        is_minor: bool = False,
    ) -> dict:
        acceptance = await self.predict_acceptance(merchant_name, user_methods)
        accepted_ids = {
            item["payment_method_id"]
            for item in acceptance["wallet_compatibility"]
            if item["accepted"]
        }
        eligible_methods = [
            pm for pm in user_methods if str(pm.id) in accepted_ids
        ]

        recs = await self.rec_engine.calculate_for_purchase(
            amount=amount,
            category_code=category,
            user_payment_methods=eligible_methods,
            coupon_code=coupon_code,
            is_minor=is_minor,
            merchant_name_raw=merchant_name,
        )

        stack_scenarios = []
        best_base = recs[0] if recs else None
        if best_base:
            stack_scenarios.append(
                {
                    "scenario_name": f"Best Single Rail: {best_base.rail_label}",
                    "layers": [
                        best_base.offer.title if best_base.offer else "Base card / UPI rail",
                        "Base card rewards on remaining payable" if best_base.reward_points_earned > 0 else "Zero duplicate counting",
                    ],
                    "combined_net_savings": float(best_base.net_benefit),
                    "final_payable": float(best_base.final_payable_amount),
                    "stacking_rule": "VALID — Instant bank discount + remaining-amount base points (where issuer allows).",
                }
            )

        # The catalogue records single-offer eligibility, but has no issuer rule
        # certifying that two specific offers may be combined. Report eligible
        # pairs on the same instrument without pricing an unconfirmed discount.
        paired_offers = set()
        for coupon in recs:
            if not coupon.offer or coupon.offer.offer_type != OfferType.COUPON_CODE or not coupon.payment_method:
                continue
            remaining = amount - coupon.instant_discount
            for bank in recs:
                if (not bank.offer or bank.offer.offer_type != OfferType.INSTANT_DISCOUNT
                        or not bank.offer.bank_id or bank.payment_method != coupon.payment_method
                        or remaining < (bank.offer.min_transaction_amount or 0)):
                    continue
                key = (coupon.offer.id, bank.offer.id, coupon.payment_method.id)
                if key in paired_offers:
                    continue
                paired_offers.add(key)
                stack_scenarios.append({
                    "scenario_name": f"Check stacking on {coupon.rail_label}",
                    "layers": [coupon.offer.title, bank.offer.title],
                    "combined_net_savings": None,
                    "final_payable": None,
                    "stacking_rule": "UNCONFIRMED — Each offer qualifies separately. Confirm combinability at checkout.",
                })

        stack_scenarios.append(
            {
                "scenario_name": "Gift Card Voucher + Bank Instant Discount",
                "layers": ["Gift balance checkout", "Bank card instant discount"],
                "combined_net_savings": 0.0,
                "final_payable": float(amount),
                "stacking_rule": "INCOMPATIBLE — Merchants exclude gift-card balance checkouts from bank instant discounts.",
            }
        )

        return {
            "merchant_name": acceptance["merchant_name"],
            "amount": float(amount),
            "acceptance": acceptance,
            "recommended_option": {
                "rail_label": best_base.rail_label if best_base else "UPI",
                "net_benefit": float(best_base.net_benefit) if best_base else 0.0,
                "final_payable": float(best_base.final_payable_amount) if best_base else float(amount),
                "explanation": best_base.explanation if best_base else "Standard UPI zero-fee checkout.",
                "confidence": best_base.confidence_level.value if best_base else "LOW",
            },
            "all_ranked_options": [
                {
                    "rank": r.rank,
                    "rail_label": r.rail_label,
                    "offer_title": r.offer.title if r.offer else None,
                    "net_benefit": float(r.net_benefit),
                    "final_payable": float(r.final_payable_amount),
                    "confidence": r.confidence_level.value,
                }
                for r in recs[:6]
            ],
            "stacking_scenarios": stack_scenarios,
        }

    # Feature 73: Payment Failure Recovery Assistant
    async def diagnose_and_recover(
        self,
        failure_reason: str,
        failed_method_label: str,
        merchant_name: str,
        amount: Decimal,
        user_methods: list[PaymentMethod],
        amount_debited: bool = False,
        is_minor: bool = False,
    ) -> dict:
        code = failure_reason.upper().strip()
        if amount_debited:
            return {
                "failure_code": code,
                "failed_method": failed_method_label,
                "probable_cause": "Debit reported; the payment outcome has not been verified.",
                "duplicate_charge_risk": "HIGH — DO NOT RETRY YET",
                "safety_steps": [
                    "Do not attempt another payment while the original debit is unresolved.",
                    "Check the original transaction with the merchant and your bank or payment provider.",
                    "Wait until the original transaction is confirmed unsuccessful and the debit is resolved before considering another payment.",
                ],
                "safe_alternatives": [],
            }
        diagnosis_map = {
            "UPI_BANK_SERVER_DOWN": (
                "NPCI / Remitter bank UPI node experienced temporary downtime.",
                "MEDIUM" if amount_debited else "LOW",
                "Check the original transaction with the bank and merchant before considering any alternative.",
            ),
            "3DS_TIMEOUT": (
                "ACS 3D-Secure OTP verification timed out or gateway session expired.",
                "HIGH" if amount_debited else "LOW",
                "Do NOT hit browser Back/Refresh if OTP was submitted. Check pending bank auth before retrying with another card or UPI.",
            ),
            "DAILY_LIMIT_EXCEEDED": (
                "Transaction exceeded NPCI UPI ₹1,00,000 daily cap (or ₹5,000 first-24h new-device limit) / card domestic online limit.",
                "LOW",
                "Confirm the applicable transaction limit with your payment provider before considering another eligible method.",
            ),
            "INTL_TXN_DISABLED": (
                "RBI tokenisation / international & contactless card controls are disabled by default on Indian cards.",
                "LOW",
                "Confirm transaction eligibility and payment controls with your bank before considering another method.",
            ),
            "GATEWAY_DECLINE": (
                "Payment aggregator declined due to network mismatch (e.g. Amex/Diners unsupported) or merchant fraud filter.",
                "MEDIUM" if amount_debited else "LOW",
                "Confirm the merchant accepts an eligible alternative and verify the original transaction outcome first.",
            ),
        }

        cause, dup_risk, safety_advice = diagnosis_map.get(
            code,
            (
                "Generic gateway or issuer decline.",
                "HIGH" if amount_debited else "MEDIUM",
                "Verify account balance/SMS first to prevent duplicate charges before choosing a backup rail.",
            ),
        )

        # Do not invent a backup rail or treat an alternate rail as proof of safety.
        failed_label = failed_method_label.strip().casefold()
        backups = [
            pm for pm in user_methods
            if pm.is_active
            and failed_label not in {pm.type.value.casefold(), (pm.nickname or "").strip().casefold()}
        ]
        safe_alternatives = []
        if backups:
            recs = await self.rec_engine.calculate_for_purchase(
                amount=amount,
                user_payment_methods=backups,
                merchant_name_raw=merchant_name,
                is_minor=is_minor,
            )
            allowed_ids = {pm.id for pm in backups}
            seen_ids = set()
            for r in recs:
                if r.payment_method is None or r.payment_method.id not in allowed_ids:
                    continue
                if r.payment_method.id in seen_ids:
                    continue
                seen_ids.add(r.payment_method.id)
                safe_alternatives.append({
                    "rank": len(safe_alternatives) + 1,
                    "rail_label": r.rail_label,
                    "net_benefit": float(r.net_benefit),
                    "final_payable": float(r.final_payable_amount),
                    "why_safe": "Conditional alternative only; verify the original payment failed and merchant acceptance before retrying.",
                })
                if len(safe_alternatives) == 3:
                    break

        return {
            "failure_code": code,
            "failed_method": failed_method_label,
            "probable_cause": cause,
            "duplicate_charge_risk": dup_risk,
            "safety_steps": [
                safety_advice,
                "Confirm SMS/statement shows no 'Pending/Authorised' debit before paying again.",
                "If the outcome is unclear, contact the payment provider and merchant; do not retry solely because a different method is available.",
            ],
            "safe_alternatives": safe_alternatives,
        }

    # Feature 75: Currency Conversion Trap Detector
    def detect_fx_and_dcc_traps(
        self,
        foreign_amount: Decimal,
        foreign_currency: str,
        card_fx_markup_pct: Decimal = Decimal("3.5"),
        merchant_offered_inr: Optional[Decimal] = None,
    ) -> dict:
        cur = foreign_currency.upper().strip()
        spot_rate = FX_MARKUP_BY_CURRENCY.get(cur, Decimal("84.50"))
        base_inr = _r2(foreign_amount * spot_rate)

        markup_fee = _r2(base_inr * card_fx_markup_pct / Decimal("100"))
        gst_on_markup = _r2(markup_fee * GST_RATE)
        true_fc_total = _r2(base_inr + markup_fee + gst_on_markup)

        # Typical DCC adds 3.5%–5.5% hidden spread + still often triggers cross-border issuer fee
        dcc_inr = merchant_offered_inr if merchant_offered_inr else _r2(base_inr * Decimal("1.055"))
        dcc_trap_loss = _r2(dcc_inr - true_fc_total)

        zero_fx_total = base_inr
        potential_zero_fx_saving = _r2(true_fc_total - zero_fx_total)

        warnings = [
            f"18% GST applies on your card's {card_fx_markup_pct}% forex markup fee (₹{gst_on_markup:,.2f}).",
        ]
        if dcc_inr > true_fc_total:
            warnings.append(
                f"DCC TRAP DETECTED: Paying in INR at merchant checkout costs ₹{dcc_trap_loss:,.2f} MORE than billing in {cur}."
            )
        if card_fx_markup_pct > Decimal("0"):
            warnings.append(
                f"A 0%-forex card (e.g. Scapia / Niyo / Infinia net of rewards) would save an additional ₹{potential_zero_fx_saving:,.2f} on this transaction."
            )

        return {
            "foreign_amount": float(foreign_amount),
            "foreign_currency": cur,
            "indicative_spot_rate_inr": float(spot_rate),
            "spot_inr_equivalent": float(base_inr),
            "card_fx_markup_pct": float(card_fx_markup_pct),
            "fx_markup_inr": float(markup_fee),
            "gst_on_markup_inr": float(gst_on_markup),
            "pay_in_foreign_currency_total_inr": float(true_fc_total),
            "pay_in_inr_dcc_total_inr": float(dcc_inr),
            "dcc_extra_cost_inr": float(dcc_trap_loss),
            "recommended_billing_currency": cur if dcc_inr >= true_fc_total else "INR",
            "warnings": warnings,
            "assumption_note": "Uses indicative FX mid-market reference rates; exact settlement depends on Visa/Mastercard/Amex clearing rate on settlement day.",
        }
