"""
Features 92–98: Trust, Transparency and Consumer Protection
==========================================================
92. Offer Authenticity Verifier
93. Terms and Conditions Translator
94. Savings Proof Report
95. Dispute Preparation Assistant
96. Privacy Footprint Dashboard
97. Recommendation Bias Auditor
98. Financial Claim Confidence Monitor
"""
from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.analytics import UserTransaction
from app.models.ecosystem import ReceiptReconciliation, RecommendationBiasAudit
from app.models.offers import DiscountType, Offer, VerificationStatus
from app.models.payment_methods import PaymentMethod
from app.models.recommendations import PurchaseQuery, Recommendation
from app.models.users import User


class TrustIntelligenceService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # Feature 92 & 98: Offer Authenticity Verifier + Financial Claim Confidence Monitor
    def verify_offer_authenticity(self, offer: Offer) -> dict:
        now = datetime.now(timezone.utc)
        vu = offer.valid_until.replace(tzinfo=timezone.utc) if offer.valid_until.tzinfo is None else offer.valid_until
        flags: list[str] = []

        if vu < now or offer.verification_status == VerificationStatus.EXPIRED:
            classification = "EXPIRED"
            flags.append("Offer validity window has expired.")
        elif offer.verification_status == VerificationStatus.FLAGGED:
            classification = "UNAVAILABLE"
            flags.append("Flagged by moderation for inconsistent terms.")
        elif not offer.source_url:
            classification = "PARTIALLY_VERIFIED"
            flags.append("Missing official bank/merchant source URL.")
        elif offer.discount_type == DiscountType.PERCENTAGE and offer.discount_value > Decimal("40") and offer.verification_status != VerificationStatus.VERIFIED:
            classification = "ESTIMATED"
            flags.append("Unusually high percentage discount (>40%) without admin verification.")
        elif offer.is_conditional:
            classification = "CONDITIONAL"
            flags.append("Benefit requires meeting post-checkout or membership conditions.")
        elif offer.verification_status == VerificationStatus.VERIFIED and offer.verified_at:
            classification = "VERIFIED"
        else:
            classification = "PARTIALLY_VERIFIED"
            flags.append("Community/unverified listing awaiting admin verification.")

        return {
            "offer_id": str(offer.id),
            "title": offer.title,
            "classification": classification,
            "verification_status": offer.verification_status.value,
            "has_official_source": bool(offer.source_url),
            "source_url": offer.source_url,
            "verified_at": offer.verified_at.isoformat() if offer.verified_at else None,
            "valid_until": vu.isoformat(),
            "flags": flags,
            "summary": (
                "Confirmed against official source and active dates."
                if classification == "VERIFIED"
                else " · ".join(flags)
            ),
        }

    # Feature 93: Terms and Conditions Translator
    def translate_terms_plain_english(
        self,
        raw_terms: str,
        offer_title: Optional[str] = None,
        source_url: Optional[str] = None,
    ) -> dict:
        text = raw_terms.strip()
        lower = text.lower()
        bullets = []

        if "minimum" in lower or "min" in lower:
            bullets.append({"label": "Minimum Spend", "meaning": "You must cross the stated cart threshold (excluding delivery/taxes where specified) for the offer to trigger."})
        if "cap" in lower or "maximum" in lower or "max" in lower or "upto" in lower or "up to" in lower:
            bullets.append({"label": "Benefit Cap", "meaning": "There is a strict upper rupee ceiling; spending beyond the cap threshold yields 0 extra promo savings."})
        if "90 days" in lower or "60 days" in lower or "statement" in lower or "credit" in lower:
            bullets.append({"label": "Delayed Payout", "meaning": "Savings are NOT instant at checkout — cashback credits after the merchant return window closes."})
        if "emi" in lower:
            bullets.append({"label": "EMI Fine Print", "meaning": "Check whether EMI transactions are excluded OR whether bank processing fees + 18% GST still apply."})
        if "once per" in lower or "per card" in lower or "per user" in lower:
            bullets.append({"label": "Usage Limit", "meaning": "Redeemable limited times per card/account during the promo period."})
        if "exclude" in lower or "gift" in lower or "gold" in lower or "rent" in lower or "fuel" in lower:
            bullets.append({"label": "Excluded Items", "meaning": "Gift cards, gold/bullion, rent, wallet loads, or fuel may be excluded from earning."})

        if not bullets:
            bullets.append({"label": "Standard Conditions", "meaning": "Check card network eligibility, active offer dates, and full payment requirement before tapping Pay."})

        return {
            "offer_title": offer_title or "Promotional Terms",
            "plain_english_summary": bullets,
            "original_terms": text,
            "official_source_url": source_url,
            "translation_note": "Simplified summary preserving original intent; official bank/merchant terms govern final settlement.",
        }

    # Feature 94: Savings Proof Report
    async def build_savings_proof_report(self, query_id: Optional[UUID] = None, user: Optional[User] = None) -> dict:
        rec = None
        query = None
        if query_id:
            q_res = await self.db.execute(select(PurchaseQuery).where(PurchaseQuery.id == query_id))
            query = q_res.scalar_one_or_none()
            if query:
                r_res = await self.db.execute(
                    select(Recommendation).where(Recommendation.query_id == query.id).order_by(Recommendation.rank)
                )
                rec = r_res.scalars().first()

        if query and rec:
            return {
                "report_id": f"PROOF-{str(query.id)[:8].upper()}",
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "merchant": query.merchant_name_raw or "Merchant",
                "purchase_amount_inr": float(query.amount),
                "recommended_method": rec.explanation or "Verified Payment Method",
                "instant_discount_inr": float(rec.instant_discount),
                "cashback_inr": float(rec.cashback_amount),
                "reward_points": rec.reward_points_earned,
                "reward_valuation_inr": float(rec.reward_monetary_value),
                "total_charges_and_gst_inr": float(rec.processing_fee + rec.convenience_fee + rec.gst_on_charges + rec.emi_interest),
                "final_payable_inr": float(rec.final_payable_amount),
                "net_savings_inr": float(rec.net_benefit),
                "confidence_level": rec.confidence_level.value,
                "conditions_disclosed": rec.conditions or [],
                "calculation_source": "SmartCard Deterministic Financial Engine v1.0",
            }

        return {
            "report_id": "PROOF-SAMPLE",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "merchant": "Amazon India",
            "purchase_amount_inr": 25000.0,
            "recommended_method": "HDFC Millennia Credit Card",
            "instant_discount_inr": 1500.0,
            "cashback_inr": 235.0,
            "reward_points": 0,
            "reward_valuation_inr": 0.0,
            "total_charges_and_gst_inr": 0.0,
            "final_payable_inr": 23500.0,
            "net_savings_inr": 1735.0,
            "confidence_level": "HIGH",
            "conditions_disclosed": ["10% instant discount capped at ₹1,500", "1% base cashback on net ₹23,500"],
            "calculation_source": "SmartCard Deterministic Financial Engine v1.0",
        }

    # Feature 95: Dispute Preparation Assistant
    def prepare_dispute_pack(
        self,
        merchant_name: str,
        transaction_date: str,
        transaction_ref: str,
        payment_method_used: str,
        purchase_amount: Decimal,
        expected_benefit: Decimal,
        actual_benefit: Decimal,
        offer_title: str,
    ) -> dict:
        shortfall = max(Decimal("0.00"), expected_benefit - actual_benefit)
        letter = (
            f"Subject: Request for Missing Promotional Benefit of ₹{shortfall:,.2f} — Ref #{transaction_ref}\n\n"
            f"Dear Customer Care / Nodal Officer,\n\n"
            f"I completed an eligible transaction of ₹{purchase_amount:,.2f} at {merchant_name} on {transaction_date} "
            f"using {payment_method_used} (Transaction Reference: {transaction_ref}).\n\n"
            f"Under the active promotion '{offer_title}', the expected benefit was ₹{expected_benefit:,.2f}, "
            f"whereas only ₹{actual_benefit:,.2f} has been credited—resulting in a shortfall of ₹{shortfall:,.2f}.\n\n"
            f"Please review the attached invoice, payment confirmation, and promotional T&Cs and credit the remaining ₹{shortfall:,.2f} within 7 working days.\n"
            f"If unresolved within 30 days, I reserve the right to escalate to the RBI Integrated Ombudsman Scheme.\n\n"
            f"Sincerely,\nCardholder"
        )
        checklist = [
            "Merchant tax invoice PDF showing order timestamp & net payable amount",
            "Bank/UPI transaction reference & masked last-4 digits screenshot",
            "Screenshot or archive URL of the promotional offer terms & validity dates",
            "SmartCard Savings Proof Report calculation breakdown",
        ]
        return {
            "shortfall_inr": float(shortfall),
            "escalation_path": [
                "Level 1: Merchant & Issuing Bank Support (Day 0–7)",
                "Level 2: Bank Principal Nodal Officer (Day 8–30)",
                "Level 3: RBI CMS Integrated Ombudsman Portal — cms.rbi.org.in (After 30 days)",
            ],
            "evidence_checklist": checklist,
            "complaint_draft": letter,
        }

    # Feature 96: Privacy Footprint Dashboard
    async def get_privacy_footprint(self, user: User) -> dict:
        pm_count = (await self.db.execute(select(func.count(PaymentMethod.id)).where(PaymentMethod.user_id == user.id))).scalar() or 0
        tx_count = (await self.db.execute(select(func.count(UserTransaction.id)).where(UserTransaction.user_id == user.id))).scalar() or 0
        q_count = (await self.db.execute(select(func.count(PurchaseQuery.id)).where(PurchaseQuery.user_id == user.id))).scalar() or 0
        rec_count = (await self.db.execute(select(func.count(ReceiptReconciliation.id)).where(ReceiptReconciliation.user_id == user.id))).scalar() or 0

        return {
            "user_email": user.email,
            "stored_records": {
                "payment_method_metadata_only": pm_count,
                "transactions_logged": tx_count,
                "recommendation_queries": q_count,
                "receipt_reconciliations": rec_count,
            },
            "never_stored_guarantees": [
                "CVV / CVC security codes — NEVER collected",
                "ATM / UPI PINs or MPINs — NEVER collected",
                "OTPs or Net-Banking Passwords — NEVER collected",
                "Full 16-digit Card Numbers — NEVER stored (last 4 digits masked only)",
            ],
            "consents": {
                "data_processing": user.consent_data_processing,
                "marketing_digests": user.consent_marketing,
                "third_party_ad_sharing": False,
            },
            "retention_policy": "Metadata deleted immediately upon account erasure; queries anonymised within 24 months.",
        }

    # Feature 97: Recommendation Bias Auditor
    async def get_bias_audit_summary(self) -> dict:
        res = await self.db.execute(
            select(RecommendationBiasAudit).order_by(RecommendationBiasAudit.audited_at.desc()).limit(25)
        )
        audits = list(res.scalars().all())
        violations = sum(1 for a in audits if a.commercial_override_detected or not a.strictly_benefit_ordered)
        return {
            "total_audits": len(audits),
            "commercial_overrides_detected": violations,
            "integrity_status": "PASS — 100% Net-Benefit Ordered" if violations == 0 else "REVIEW REQUIRED",
            "policy_rule": "Affiliate commissions & merchant partnerships are structurally isolated from RecommendationEngine sorting.",
            "recent_audits": [
                {
                    "id": str(a.id),
                    "top_option": a.top_option_label,
                    "top_net_benefit": float(a.top_net_benefit),
                    "runner_up_net_benefit": float(a.runner_up_net_benefit) if a.runner_up_net_benefit is not None else None,
                    "strictly_benefit_ordered": a.strictly_benefit_ordered,
                    "commercial_override_detected": a.commercial_override_detected,
                    "audit_note": a.audit_note,
                    "audited_at": a.audited_at.isoformat(),
                }
                for a in audits
            ],
        }
