"""
Features 123–134: Personalised Financial Experiences & Platform Intelligence
=============================================================================
123. Student-Friendly SmartCard Mode
124. Cash and Digital Spending Bridge
125. Shared Household Purchase Planner
126. Financial Language Localiser
127. Personal Financial Glossary
128. SmartCard Accessibility Voice Guide (narration scripts & voice hints)
129. Financial Data Portability Centre
130. Payment Rule Change Simulator
131. Offer Data Conflict Resolver
132. Merchant Category Intelligence
133. SmartCard Integration Health Centre
134. SmartCard Personalisation Studio
"""
from __future__ import annotations

import csv
import io
import json
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.analytics import UserTransaction
from app.models.merchants import Merchant, MerchantCategory
from app.models.nextgen import (
    CashExpenseRecord,
    HouseholdGroup,
    HouseholdMember,
    HouseholdPlannedPurchase,
    OfferConflictRecord,
    PaymentMandate,
    PaymentRecordVaultItem,
    ProviderHealthStatus,
)
from app.models.offers import Offer, VerificationStatus
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.recommendation.engine import RecommendationEngine

TWO_PLACES = Decimal("0.01")


def _r2(v: Decimal) -> Decimal:
    return v.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


EXTENDED_GLOSSARY = [
    {"term": "MCC (Merchant Category Code)", "category": "Classification", "definition": "4-digit network code identifying merchant business type (e.g. 5411 Grocery, 5541 Fuel, 5812 Dining). Determines reward multipliers & exclusions."},
    {"term": "DCC (Dynamic Currency Conversion)", "category": "International", "definition": "Overseas terminal offering to bill you in INR instead of local currency with a hidden 4%–7% exchange spread."},
    {"term": "CoFT (Card-on-File Tokenisation)", "category": "Security", "definition": "RBI-mandated cryptographic token replacing real 16-digit card numbers at online checkouts."},
    {"term": "Instant Discount vs Cashback", "category": "Offers", "definition": "Instant discount cuts checkout amount today; cashback credits weeks later and risks return/cap conditions."},
    {"term": "Cashback Cap", "category": "Offers", "definition": "Maximum rupee ceiling per card/month; spending past cap threshold earns zero promotional benefit."},
    {"term": "No-Cost EMI Interest GST", "category": "EMI", "definition": "Even when merchant reimburses EMI interest as upfront discount, 18% GST on bank interest + processing fee remain payable."},
    {"term": "UPI AutoPay / e-NACH", "category": "Mandates", "definition": "Recurring auto-debit instructions with capped limits & 24-hour pre-debit notices under RBI e-mandate norms."},
    {"term": "RBI T+1 / T+5 Reversal TAT", "category": "Protection", "definition": "Failed UPI debits must auto-reverse within T+1 business day; card/ATM failures within T+5 days before ₹100/day penalty applies."},
    {"term": "Reward Realisability Factor", "category": "Rewards", "definition": "Conservative haircut applied to nominal point value reflecting redemption fees, expiry & voucher restrictions."},
    {"term": "Zero-Surcharge UPI Rail", "category": "Payments", "definition": "Person-to-merchant UPI under NPCI framework carrying zero consumer MDR for day-to-day spends."},
]

LOCALISED_TERMS = {
    "en": {
        "language_name": "English",
        "items": [
            {"term": "Net Benefit", "local_title": "Net Benefit (True Saving)", "explanation": "Actual money saved after subtracting processing charges, fees, GST, and forfeited discounts.", "example": "₹1,500 discount minus ₹99 fee & ₹18 GST = ₹1,383 net saving."},
            {"term": "Instant Discount", "local_title": "Instant Discount", "explanation": "Price cut applied immediately on the payment page before money leaves your account.", "example": "Paying ₹23,500 instead of ₹25,000 at checkout."},
            {"term": "Cashback Cap", "local_title": "Cashback Cap", "explanation": "Maximum cashback limit allowed per transaction or month.", "example": "5% cashback capped at ₹500 means ₹10,000 maxes out the offer."},
            {"term": "UPI AutoPay", "local_title": "UPI AutoPay Mandate", "explanation": "Recurring permission up to a chosen rupee limit that you can pause or revoke anytime in your UPI app.", "example": "Monthly ₹149 streaming subscription auto-debit."},
        ],
    },
    "hi": {
        "language_name": "हिन्दी (Hindi)",
        "items": [
            {"term": "Net Benefit", "local_title": "शुद्ध बचत (असली फायदा)", "explanation": "सभी फीस, चार्ज और 18% GST घटाने के बाद आपकी जेब में बची असली रकम।", "example": "₹1,500 छूट में से ₹117 चार्ज घटने पर असली बचत ₹1,383 है।"},
            {"term": "Instant Discount", "local_title": "तुरंत छूट (इंस्टेंट डिस्काउंट)", "explanation": "पेमेंट करते समय ही बिल की राशि तुरंत कम हो जाना।", "example": "₹25,000 के सामान पर चेकआउट पर सीधे ₹23,500 देना।"},
            {"term": "Cashback Cap", "local_title": "कैशबैक की अधिकतम सीमा (कैप)", "explanation": "किसी ऑफर या महीने में मिलने वाले अधिकतम कैशबैक की सीमा।", "example": "5% कैशबैक (अधिकतम ₹500) का अर्थ ₹10,000 से अधिक खर्च पर अतिरिक्त कैशबैक नहीं मिलेगा।"},
            {"term": "UPI AutoPay", "local_title": "यूपीआई ऑटो-पे (ऑटोमैटिक पेमेंट अनुमति)", "explanation": "तय सीमा तक हर महीने कटने वाले बिल की अनुमति, जिसे आप कभी भी अपने UPI ऐप से बंद कर सकते हैं।", "example": "हर महीने ₹149 सब्सक्रिप्शन अपने आप कटना।"},
        ],
    },
    "ta": {
        "language_name": "தமிழ் (Tamil)",
        "items": [
            {"term": "Net Benefit", "local_title": "நிகர சேமிப்பு (உண்மையான லாபம்)", "explanation": "கட்டணங்கள் மற்றும் 18% GST கழித்த பிறகு உங்களுக்குக் கிடைக்கும் உண்மையான சேமிப்பு.", "example": "₹1,500 தள்ளுபடியில் ₹117 கட்டணம் கழித்தால் நிகர சேமிப்பு ₹1,383."},
            {"term": "Instant Discount", "local_title": "உடனடி தள்ளுபடி", "explanation": "பணம் செலுத்தும் போதே பில் தொகையில் உடனடியாகக் குறையும் தள்ளுபடி.", "example": "₹25,000 பொருளுக்கு ₹23,500 மட்டும் செலுத்துவது."},
            {"term": "Cashback Cap", "local_title": "கேஷ்பேக் உச்சவரம்பு", "explanation": "ஒரு பரிவர்த்தனை அல்லது மாதத்தில் பெறக்கூடிய அதிகபட்ச கேஷ்பேக் வரம்பு.", "example": "5% கேஷ்பேக் அதிகபட்சம் ₹500 என்றால் ₹10,000-க்கு மேல் கூடுதல் சலுகை இல்லை."},
            {"term": "UPI AutoPay", "local_title": "UPI தானியங்கி கட்டணம்", "explanation": "நீங்கள் நிர்ணயித்த வரம்பிற்குள் மாதாந்திர பில்கள் தானாக செலுத்தப்படும் வசதி; எப்போது வேண்டுமானாலும் ரத்து செய்யலாம்.", "example": "மாதம் ₹149 சந்தா தானாகப் புதுப்பிக்கப்படுதல்."},
        ],
    },
    "te": {
        "language_name": "తెలుగు (Telugu)",
        "items": [
            {"term": "Net Benefit", "local_title": "నికర ఆదా (అసలు లాభం)", "explanation": "ప్రాసెసింగ్ ఛార్జీలు మరియు 18% GST తీసివేసిన తర్వాత మిగిలే అసలు ఆదా మొత్తం.", "example": "₹1,500 తగ్గింపులో ₹117 ఛార్జీలు పోగా నికర ఆదా ₹1,383."},
            {"term": "Instant Discount", "local_title": "తక్షణ తగ్గింపు", "explanation": "చెల్లింపు సమయంలోనే బిల్లు మొత్తం వెంటనే తగ్గడం.", "example": "₹25,000 కొనుగోలుకు చెక్‌అవుట్‌లో ₹23,500 మాత్రమే చెల్లించడం."},
            {"term": "Cashback Cap", "local_title": "క్యాష్‌బ్యాక్ గరిష్ట పరిమితి", "explanation": "ఒక ఆఫర్ లేదా నెలలో లభించే గరిష్ట క్యాష్‌బ్యాక్ పరిమితి.", "example": "5% క్యాష్‌బ్యాక్ గరిష్టంగా ₹500 అంటే ₹10,000 తర్వాత అదనపు క్యాష్‌బ్యాక్ రాదు."},
            {"term": "UPI AutoPay", "local_title": "యూపీఐ ఆటో-పే", "explanation": "నెలవారీ బిల్లుల కోసం మీ UPI యాప్‌లో ఎప్పుడైనా ఆపగలిగే ఆటోమేటిక్ చెల్లింపు అనుమతి.", "example": "నెలకు ₹149 సబ్‌స్క్రిప్షన్ ఆటోమేటిక్‌గా చెల్లించడం."},
        ],
    },
    "mr": {
        "language_name": "मराठी (Marathi)",
        "items": [
            {"term": "Net Benefit", "local_title": "निव्वळ बचत (खरा फायदा)", "explanation": "प्रोसेसिंग शुल्क आणि 18% GST वजा करून हातात उरणारी खरी बचत.", "example": "₹1,500 सवलतीतून ₹117 शुल्क वजा जाता ₹1,383 निव्वळ बचत."},
            {"term": "Instant Discount", "local_title": "त्वरित सवलत", "explanation": "पेमेंट करताना लगेचच एकूण बिलाची रक्कम कमी होणे.", "example": "₹25,000 ऐवजी चेकआउटला थेट ₹23,500 भरणे."},
            {"term": "Cashback Cap", "local_title": "कॅशबॅक मर्यादा (कॅप)", "explanation": "एका व्यवहारावर किंवा महिन्यात मिळणाऱ्या कमाल कॅशबॅकची मर्यादा.", "example": "5% कॅशबॅक कमाल ₹500 म्हणजे ₹10,000 नंतर अधिक लाभ मिळत नाही."},
            {"term": "UPI AutoPay", "local_title": "UPI ऑटो-पे मँडेट", "explanation": "ठराविक मर्यादेपर्यंत आपोआप होणारे पेमेंट; जे तुम्ही UPI अ‍ॅपवरून कधीही बंद करू शकता.", "example": "दरमहा ₹149 सबस्क्रिप्शन पेमेंट."},
        ],
    },
}


class ExperiencePlatformService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.rec_engine = RecommendationEngine(db)

    # Feature 123: Student-Friendly SmartCard Mode
    def build_student_overview(self, monthly_allowance: Decimal, upi_spends_pct: int = 80) -> dict:
        needs = _r2(monthly_allowance * Decimal("0.55"))
        wants = _r2(monthly_allowance * Decimal("0.25"))
        savings_reserve = _r2(monthly_allowance * Decimal("0.20"))
        return {
            "mode": "STUDENT_SAFE_NO_CREDIT_PITCH",
            "monthly_budget_inr": float(_r2(monthly_allowance)),
            "suggested_55_25_20_split": {
                "essentials_hostel_food_transit_inr": float(needs),
                "discretionary_books_outings_inr": float(wants),
                "emergency_savings_reserve_inr": float(savings_reserve),
            },
            "smart_zero_debt_habits": [
                "Use UPI Lite / zero-fee savings debit cards instead of BNPL or high-APR pay-later loans.",
                "Watch Rs. 10-49 app delivery/platform fees on food orders — batching weekly saves more than card coupons.",
                "Verify student ID discounts on laptops, rail concessions & software before checkout.",
            ],
            "restricted_products_notice": "Credit card applications and credit limit upsells are strictly hidden in Student Mode.",
        }

    # Feature 124: Cash & Digital Spending Bridge
    async def get_cash_digital_bridge(self, user_id: UUID) -> dict:
        txns = (await self.db.execute(select(UserTransaction).where(UserTransaction.user_id == user_id))).scalars().all()
        cash = (
            await self.db.execute(select(CashExpenseRecord).where(CashExpenseRecord.user_id == user_id).order_by(CashExpenseRecord.spent_at.desc()))
        ).scalars().all()

        digital_sum = sum((t.amount for t in txns), Decimal("0.00"))
        cash_sum = sum((c.amount for c in cash), Decimal("0.00"))
        grand = digital_sum + cash_sum
        cash_pct = _r2((cash_sum / grand) * Decimal("100")) if grand > 0 else Decimal("0.00")

        return {
            "digital_spent_inr": float(_r2(digital_sum)),
            "cash_spent_inr": float(_r2(cash_sum)),
            "combined_total_inr": float(_r2(grand)),
            "cash_share_pct": float(cash_pct),
            "digital_share_pct": float(_r2(Decimal("100") - cash_pct)) if grand > 0 else 0.0,
            "cash_entries": [
                {
                    "id": str(c.id),
                    "merchant_name": c.merchant_name,
                    "category": c.category,
                    "amount": float(c.amount),
                    "notes": c.notes,
                    "missed_digital_benefit_hint": c.missed_digital_benefit_hint,
                    "spent_at": c.spent_at.isoformat(),
                }
                for c in cash
            ],
        }

    # Feature 125: Shared Household Purchase Planner
    async def get_household_readonly(self, user: User) -> dict:
        """Read-only household view: never mutates the database on GET."""
        res = await self.db.execute(select(HouseholdGroup).where(HouseholdGroup.owner_user_id == user.id))
        hh = res.scalars().first()
        if hh:
            return await self.serialize_household(hh)
        first_name = (user.full_name or "My").split()[0]
        return {
            "id": None,
            "initialized": False,
            "name": f"{first_name}'s Household",
            "invite_code": f"FAM-{str(user.id)[:6].upper()}",
            "privacy_notice": "Only consenting members share planned spend totals — card numbers & personal balances stay strictly private.",
            "members": [
                {
                    "id": None,
                    "display_name": user.full_name,
                    "role": "OWNER",
                    "preferred_payment_summary": "UPI / Debit / Credit",
                    "consent_share_plans": True,
                }
            ],
            "planned_purchases": [],
            "summary": {
                "planned_spend_inr": 0.0,
                "projected_household_savings_inr": 0.0,
            },
        }

    async def get_or_create_household(self, user: User) -> HouseholdGroup:
        res = await self.db.execute(select(HouseholdGroup).where(HouseholdGroup.owner_user_id == user.id))
        hh = res.scalars().first()
        if hh:
            return hh
        first_name = (user.full_name or "My").split()[0]
        try:
            async with self.db.begin_nested():
                hh = HouseholdGroup(
                    owner_user_id=user.id,
                    name=f"{first_name}'s Household",
                    invite_code=f"FAM-{str(user.id)[:6].upper()}",
                )
                self.db.add(hh)
                await self.db.flush()
                self.db.add(
                    HouseholdMember(
                        household_id=hh.id,
                        user_id=user.id,
                        display_name=user.full_name,
                        role="OWNER",
                        preferred_payment_summary="UPI / Debit / Credit",
                        consent_share_plans=True,
                    )
                )
                await self.db.flush()
            return hh
        except IntegrityError:
            res = await self.db.execute(select(HouseholdGroup).where(HouseholdGroup.owner_user_id == user.id))
            existing = res.scalars().first()
            if existing:
                return existing
            raise

    async def serialize_household(self, hh: HouseholdGroup) -> dict:
        members = (
            await self.db.execute(select(HouseholdMember).where(HouseholdMember.household_id == hh.id))
        ).scalars().all()
        plans = (
            await self.db.execute(
                select(HouseholdPlannedPurchase)
                .where(HouseholdPlannedPurchase.household_id == hh.id)
                .order_by(HouseholdPlannedPurchase.created_at.desc())
            )
        ).scalars().all()
        total_est = sum((p.estimated_amount for p in plans), Decimal("0.00"))
        total_saved = sum((p.estimated_savings for p in plans), Decimal("0.00"))
        return {
            "id": str(hh.id),
            "name": hh.name,
            "invite_code": hh.invite_code,
            "privacy_notice": "Only consenting members share planned spend totals — card numbers & personal balances stay strictly private.",
            "members": [
                {
                    "id": str(m.id),
                    "display_name": m.display_name,
                    "role": m.role,
                    "preferred_payment_summary": m.preferred_payment_summary,
                    "consent_share_plans": m.consent_share_plans,
                }
                for m in members
            ],
            "planned_purchases": [
                {
                    "id": str(p.id),
                    "item_name": p.item_name,
                    "target_merchant": p.target_merchant,
                    "category": p.category,
                    "estimated_amount": float(p.estimated_amount),
                    "assigned_member_name": p.assigned_member_name,
                    "recommended_rail": p.recommended_rail,
                    "estimated_savings": float(p.estimated_savings),
                    "status": p.status,
                    "notes": p.notes,
                }
                for p in plans
            ],
            "summary": {
                "planned_spend_inr": float(_r2(total_est)),
                "projected_household_savings_inr": float(_r2(total_saved)),
            },
        }

    # Feature 129: Financial Data Portability Centre
    async def build_portable_export(self, user: User, fmt: str = "json") -> tuple[str, str]:
        pms = (await self.db.execute(select(PaymentMethod).where(PaymentMethod.user_id == user.id))).scalars().all()
        txns = (await self.db.execute(select(UserTransaction).where(UserTransaction.user_id == user.id))).scalars().all()
        cash = (await self.db.execute(select(CashExpenseRecord).where(CashExpenseRecord.user_id == user.id))).scalars().all()
        vault = (await self.db.execute(select(PaymentRecordVaultItem).where(PaymentRecordVaultItem.user_id == user.id))).scalars().all()
        mandates = (await self.db.execute(select(PaymentMandate).where(PaymentMandate.user_id == user.id))).scalars().all()

        if fmt.lower() == "csv":
            buf = io.StringIO()
            w = csv.writer(buf)
            w.writerow(["record_type", "merchant_or_label", "amount_inr", "savings_or_limit", "date_iso"])
            for t in txns:
                w.writerow(["DIGITAL_TXN", t.merchant_name_raw or "Merchant", str(t.amount), str(t.cashback_earned + t.discount_received), t.transaction_at.isoformat()])
            for c in cash:
                w.writerow(["CASH_EXPENSE", c.merchant_name, str(c.amount), "0", c.spent_at.isoformat()])
            for v in vault:
                w.writerow([f"VAULT_{v.record_type}", v.merchant_name, str(v.total_amount), str(v.discount_amount), v.recorded_at.isoformat()])
            for m in mandates:
                w.writerow(["MANDATE", m.merchant_name, str(m.amount_limit), m.status, m.created_at.isoformat()])
            return buf.getvalue(), "text/csv"

        payload = {
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "standard": "DPDP-2023-Portable-Archive-v2",
            "user_profile": {
                "email": user.email,
                "full_name": user.full_name,
                "consent_data_processing": user.consent_data_processing,
                "consent_marketing": user.consent_marketing,
            },
            "payment_methods_masked": [
                {"type": p.type.value, "nickname": p.nickname, "last4": p.last4, "network": p.network.value if p.network else None}
                for p in pms
            ],
            "digital_transactions": [
                {"merchant": t.merchant_name_raw, "amount": float(t.amount), "cashback": float(t.cashback_earned), "discount": float(t.discount_received), "date": t.transaction_at.isoformat()}
                for t in txns
            ],
            "cash_expenses": [
                {"merchant": c.merchant_name, "category": c.category, "amount": float(c.amount), "date": c.spent_at.isoformat()}
                for c in cash
            ],
            "vault_records": [
                {"type": v.record_type, "merchant": v.merchant_name, "ref": v.transaction_ref, "total": float(v.total_amount), "date": v.recorded_at.isoformat()}
                for v in vault
            ],
            "mandates": [
                {"merchant": m.merchant_name, "rail": m.rail, "limit": float(m.amount_limit), "status": m.status}
                for m in mandates
            ],
        }
        return json.dumps(payload, indent=2), "application/json"

    # Feature 130: Payment Rule Change Simulator
    # Feature 130: Payment Rule Change Simulator
    async def simulate_rule_change(
        self,
        amount: Decimal,
        merchant_name: str,
        user_methods: list[PaymentMethod],
        simulated_cap_inr: Optional[Decimal] = None,
        monthly_cap_inr: Optional[Decimal] = None,
        monthly_used_inr: Decimal = Decimal("0.00"),
        simulated_point_value_inr: Optional[Decimal] = None,
        simulated_convenience_fee_pct: Decimal = Decimal("0.00"),
        gst_rate_pct: Decimal = Decimal("18.00"),
        evaluated_rail_hint: Optional[str] = None,
    ) -> dict:
        from datetime import timedelta

        recs = await self.rec_engine.calculate_for_purchase(
            amount=amount,
            user_payment_methods=user_methods,
            merchant_name_raw=merchant_name,
        )

        baseline = recs[0] if recs else None
        if recs and evaluated_rail_hint:
            hint_u = evaluated_rail_hint.strip().upper()
            if hint_u == "UPI":
                matched = next(
                    (
                        r for r in recs
                        if (r.payment_method and r.payment_method.type.value == "UPI")
                        or ("UPI" in r.rail_label.upper() and "CREDIT CARD" not in r.rail_label.upper())
                    ),
                    None,
                )
                if matched:
                    baseline = matched
            elif hint_u in ("CREDIT_CARD", "DEBIT_CARD", "WALLET", "NET_BANKING"):
                matched = next(
                    (
                        r for r in recs
                        if (r.payment_method and r.payment_method.type.value == hint_u)
                        or hint_u.replace("_", " ") in r.rail_label.upper()
                    ),
                    None,
                )
                if matched:
                    baseline = matched

        base_benefit = baseline.net_benefit if baseline else Decimal("0.00")
        rail_label = baseline.rail_label if baseline else "UPI (Direct / RuPay QR)"
        if baseline and baseline.payment_method:
            rail_type = baseline.payment_method.type.value
        elif "UPI" in rail_label.upper() and "CREDIT CARD" not in rail_label.upper():
            rail_type = "UPI"
        elif "DEBIT" in rail_label.upper():
            rail_type = "DEBIT_CARD"
        elif "WALLET" in rail_label.upper():
            rail_type = "WALLET"
        elif "NET BANKING" in rail_label.upper():
            rail_type = "NET_BANKING"
        else:
            rail_type = "CREDIT_CARD"

        supports_reward_points = bool(
            baseline and baseline.reward_points_earned > 0 and rail_type not in ("UPI", "NET_BANKING", "WALLET")
        )

        # Apply hypothetical rule shifts deterministically without altering database rows
        sim_benefit = base_benefit
        base_instant_disc = baseline.instant_discount if baseline else Decimal("0.00")
        base_cashback = baseline.cashback_amount if baseline else Decimal("0.00")
        base_promo = base_instant_disc + base_cashback
        base_reward_val = baseline.reward_monetary_value if baseline else Decimal("0.00")
        sim_reward_val = base_reward_val
        effective_promo = base_promo

        point_override_applied = False
        if baseline and simulated_point_value_inr is not None and supports_reward_points:
            sim_reward_val = Decimal(baseline.reward_points_earned) * simulated_point_value_inr
            sim_benefit = sim_benefit - base_reward_val + sim_reward_val
            point_override_applied = True

        remaining_monthly_allowance: Optional[Decimal] = None
        monthly_utilisation_pct: Optional[Decimal] = None
        if monthly_cap_inr is not None:
            remaining_monthly_allowance = max(Decimal("0.00"), monthly_cap_inr - monthly_used_inr)
            if monthly_cap_inr > Decimal("0"):
                monthly_utilisation_pct = _r2(min(Decimal("100.00"), (monthly_used_inr / monthly_cap_inr) * Decimal("100")))
            else:
                monthly_utilisation_pct = Decimal("100.00") if monthly_used_inr > Decimal("0") else Decimal("0.00")

        if baseline and (simulated_cap_inr is not None or remaining_monthly_allowance is not None):
            capped = effective_promo
            if simulated_cap_inr is not None:
                capped = min(capped, simulated_cap_inr)
            if remaining_monthly_allowance is not None:
                capped = min(capped, remaining_monthly_allowance)
            effective_promo = capped
            sim_benefit = sim_benefit - base_promo + effective_promo

        fee = Decimal("0.00")
        fee_gst = Decimal("0.00")
        total_fee_with_gst = Decimal("0.00")
        gst_multiplier = gst_rate_pct / Decimal("100")
        if simulated_convenience_fee_pct > Decimal("0"):
            fee = amount * (simulated_convenience_fee_pct / Decimal("100"))
            fee_gst = fee * gst_multiplier
            total_fee_with_gst = fee + fee_gst
            sim_benefit = sim_benefit - fee - fee_gst

        sim_benefit = _r2(sim_benefit)
        base_benefit_r = _r2(base_benefit)
        delta = _r2(sim_benefit - base_benefit_r)
        delta_pct = (
            _r2((delta / base_benefit_r) * Decimal("100"))
            if base_benefit_r > Decimal("0")
            else None
        )
        is_net_cost = sim_benefit < Decimal("0.00")
        net_cost_inr = _r2(abs(sim_benefit)) if is_net_cost else Decimal("0.00")

        now_utc = datetime.now(timezone.utc)
        next_month_first = (now_utc.replace(day=1) + timedelta(days=32)).replace(day=1).date().isoformat()

        assumptions = [
            f"Convenience fee GST modelled at {float(gst_rate_pct):.1f}% on gateway/surcharge fee per Indian GST norms.",
            "All arithmetic executed using Decimal fixed-point rounding (ROUND_HALF_UP to ₹0.01).",
        ]
        if not supports_reward_points:
            assumptions.append(
                f"Evaluated rail ({rail_label}) earns direct cashback/instant discount without reward points; reward point devaluation override is N/A."
            )
        if monthly_cap_inr is not None:
            assumptions.append(
                f"Monthly allowance tracks user-declared ₹{float(_r2(monthly_used_inr)):,.2f} used against ₹{float(_r2(monthly_cap_inr)):,.2f} cap; resets next cycle (est. {next_month_first} if calendar-month cycle)."
            )
        else:
            assumptions.append(
                "No monthly cap limit supplied; only per-transaction promo cap is enforced unless monthly cap is specified."
            )

        provenance = {
            "engine": "SmartCard Deterministic Decimal Rule Simulator",
            "offer_data_source": (
                baseline.data_source if baseline else "No matching active offer — base rail calculation"
            ),
            "last_verified_at": baseline.last_verified_at if baseline else None,
            "wallet_scope": (
                f"{len(user_methods)} active wallet method(s)"
                if user_methods
                else "Public benchmark rails (sign in to evaluate personal cards)"
            ),
            "monthly_usage_source": "User-supplied declaration" if monthly_cap_inr is not None else "Not configured",
        }

        return {
            "merchant_name": merchant_name,
            "purchase_amount_inr": float(_r2(amount)),
            "baseline_best_rail": rail_label,
            "rail_type": rail_type,
            "supports_reward_points": supports_reward_points,
            "point_override_applied": point_override_applied,
            "baseline_net_benefit_inr": float(base_benefit_r),
            "simulated_net_benefit_inr": float(sim_benefit),
            "is_net_cost": is_net_cost,
            "net_cost_inr": float(net_cost_inr),
            "impact_delta_inr": float(delta),
            "impact_delta_pct": float(delta_pct) if delta_pct is not None else None,
            "winner_remains_worthwhile": sim_benefit > Decimal("0"),
            "cap_status": {
                "per_txn_cap_inr": float(_r2(simulated_cap_inr)) if simulated_cap_inr is not None else None,
                "monthly_cap_inr": float(_r2(monthly_cap_inr)) if monthly_cap_inr is not None else None,
                "monthly_used_inr": float(_r2(monthly_used_inr)),
                "remaining_monthly_allowance_inr": (
                    float(_r2(remaining_monthly_allowance)) if remaining_monthly_allowance is not None else None
                ),
                "monthly_utilisation_pct": float(monthly_utilisation_pct) if monthly_utilisation_pct is not None else None,
                "billing_period_label": "Calendar Month (Estimated; verify card statement cycle)",
                "estimated_reset_date": next_month_first,
            },
            "breakdown": {
                "baseline_instant_discount_inr": float(_r2(base_instant_disc)),
                "baseline_cashback_inr": float(_r2(base_cashback)),
                "baseline_promo_total_inr": float(_r2(base_promo)),
                "simulated_promo_after_caps_inr": float(_r2(effective_promo)),
                "reward_points_earned": baseline.reward_points_earned if baseline else 0,
                "baseline_reward_value_inr": float(_r2(base_reward_val)),
                "simulated_reward_value_inr": float(_r2(sim_reward_val)),
                "convenience_fee_pct": float(simulated_convenience_fee_pct),
                "gross_convenience_fee_inr": float(_r2(fee)),
                "gst_rate_pct": float(gst_rate_pct),
                "gst_on_fee_inr": float(_r2(fee_gst)),
                "total_fee_with_gst_inr": float(_r2(total_fee_with_gst)),
                "net_outcome_inr": float(sim_benefit),
            },
            "assumptions": assumptions,
            "provenance": provenance,
            "simulation_note": (
                f"Hypothetical simulation yields a net out-of-pocket COST of ₹{float(net_cost_inr):,.2f} after convenience fee + GST."
                if is_net_cost
                else "Hypothetical rule sensitivity model — official active rules remain unchanged."
            ),
        }

    # Feature 131: Offer Data Conflict Resolver
    async def scan_and_list_conflicts(self) -> list[dict]:
        rows = (await self.db.execute(select(OfferConflictRecord).order_by(OfferConflictRecord.created_at.desc()))).scalars().all()
        return [
            {
                "id": str(r.id),
                "offer_id": str(r.offer_id) if r.offer_id else None,
                "title": r.title,
                "source_a_name": r.source_a_name,
                "source_a_claim": r.source_a_claim,
                "source_b_name": r.source_b_name,
                "source_b_claim": r.source_b_claim,
                "severity": r.severity,
                "status": r.status,
                "resolution_note": r.resolution_note,
                "resolved_by": r.resolved_by,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]

    # Feature 132: Merchant Category Intelligence
    async def analyze_merchant_category(self, merchant_query: str) -> dict:
        ql = merchant_query.lower().strip()
        merchants = (
            await self.db.execute(select(Merchant).options(selectinload(Merchant.category)))
        ).scalars().all()
        found = next(
            (m for m in merchants if ql in m.name.lower() or m.name.lower() in ql or any(ql in str(a).lower() for a in (m.aliases or []))),
            None,
        )

        if found and found.category:
            cat_code = found.category.code
            cat_name = found.category.name
            certainty = "VERIFIED_MERCHANT_MCC"
            exclusions = []
            if cat_code == "FUEL":
                exclusions.append("Most credit cards exclude Fuel (MCC 5541) from reward points & require waiver thresholds (₹400–₹4,000).")
            elif cat_code in ("UTILITIES", "GROCERIES"):
                exclusions.append("Watch monthly category reward caps on utility & grocery bills.")
            elif cat_code == "ECOMMERCE":
                exclusions.append("Gift card / wallet sub-checkouts on marketplaces may re-classify as MCC 6012/6540 and forfeit rewards.")
            else:
                exclusions.append("Eligible for standard retail category multipliers unless checkout switches to EMI or wallet load.")
            return {
                "merchant_query": merchant_query,
                "matched_merchant": found.name,
                "category_code": cat_code,
                "category_name": cat_name,
                "certainty": certainty,
                "benefit_impact_warnings": exclusions,
            }

        return {
            "merchant_query": merchant_query,
            "matched_merchant": None,
            "category_code": "UNCERTAIN",
            "category_name": "Unclassified / Aggregator Merchant",
            "certainty": "UNCERTAIN_CLASSIFICATION",
            "benefit_impact_warnings": [
                "Merchant is not matched in verified MCC directory. Third-party aggregators or P2P QRs may settle under Misc/Utility codes and earn 0 card rewards.",
                "Test a small amount or prefer instant discounts / zero-fee UPI when category multipliers are uncertain.",
            ],
        }

    # Feature 133: Integration Health Centre
    async def get_integration_health(self) -> dict:
        from app.core.config import settings
        from app.services.ai.router import provider_authorization_matrix

        providers = (
            await self.db.execute(select(ProviderHealthStatus).order_by(ProviderHealthStatus.provider_type, ProviderHealthStatus.provider_name))
        ).scalars().all()
        offers_unverified = (
            await self.db.execute(select(Offer).where(Offer.verification_status == VerificationStatus.UNVERIFIED))
        ).scalars().all()
        open_conflicts = (
            await self.db.execute(select(OfferConflictRecord).where(OfferConflictRecord.status != "RESOLVED"))
        ).scalars().all()

        return {
            "services": [
                {
                    "id": str(p.id),
                    "name": p.provider_name,
                    "type": p.provider_type,
                    "status": p.status,
                    "latency_ms": p.latency_ms,
                    "success_rate_pct": float(p.success_rate_pct),
                    "stale_data_flag": p.stale_data_flag,
                    "error_count_24h": p.error_count_24h,
                    "incident_summary": p.incident_summary,
                    "last_checked_at": p.last_checked_at.isoformat(),
                    "telemetry_source": (
                        "Internal Engine Health"
                        if p.provider_type == "INTERNAL_SERVICE"
                        else "Curated Issuer Incident Feed (Not live bank telemetry)"
                    ),
                }
                for p in providers
            ],
            "telemetry_disclosure": (
                "Internal service status reflects live backend checks; third-party bank & UPI rail metrics reflect manually curated/seeded incident records unless external webhooks are configured."
            ),
            "ai_providers": provider_authorization_matrix(),
            "cloud_integrations": {
                "google_cloud_project_configured": bool(settings.GOOGLE_CLOUD_PROJECT),
                "firebase_project_configured": bool(settings.FIREBASE_PROJECT_ID),
                "redis_configured": bool(settings.REDIS_URL),
                "database_engine": "sqlite" if settings.DATABASE_URL.startswith("sqlite") else "postgresql",
            },
            "unverified_offers_queue": len(offers_unverified),
            "unresolved_offer_conflicts": len(open_conflicts),
            "overall_platform_health": "HEALTHY_WITH_ADVISORIES" if any(p.status != "OPERATIONAL" for p in providers) else "HEALTHY",
        }
