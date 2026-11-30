"""
SmartCard AI — Pluggable AI Payment Assistant
=============================================
Interprets natural language purchase queries, invokes the deterministic
RecommendationEngine, and routes optional language polishing through
MultiModelRouter with strict PII redaction and numeric grounding checks.
NEVER fabricates financial figures independently.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.payment_methods import PaymentMethod
from app.services.ai.router import MultiModelRouter
from app.services.recommendation.engine import RecommendationEngine, RecommendationResult


KNOWN_MERCHANTS = [
    "amazon", "flipkart", "myntra", "swiggy", "zomato", "blinkit", "bigbasket",
    "makemytrip", "cleartrip", "goibibo", "irctc", "yatra", "bookmyshow",
    "ajio", "meesho", "jiomart", "dmart", "indianoil", "hpcl", "bpcl", "uber", "nykaa",
]

CATEGORY_KEYWORDS = {
    "flight": ("TRAVEL", "Travel"),
    "hotel": ("TRAVEL", "Travel"),
    "train": ("TRAVEL", "Travel"),
    "travel": ("TRAVEL", "Travel"),
    "food": ("FOOD", "Food & Dining"),
    "dinner": ("FOOD", "Food & Dining"),
    "lunch": ("FOOD", "Food & Dining"),
    "grocer": ("GROCERIES", "Groceries"),
    "fuel": ("FUEL", "Fuel"),
    "petrol": ("FUEL", "Fuel"),
    "diesel": ("FUEL", "Fuel"),
    "laptop": ("ELECTRONICS", "Electronics"),
    "phone": ("ELECTRONICS", "Electronics"),
    "iphone": ("ELECTRONICS", "Electronics"),
    "tv": ("ELECTRONICS", "Electronics"),
    "electronic": ("ELECTRONICS", "Electronics"),
    "movie": ("ENTERTAINMENT", "Entertainment"),
    "fashion": ("FASHION", "Fashion"),
    "clothes": ("FASHION", "Fashion"),
    "bill": ("UTILITIES", "Utilities"),
    "electricity": ("UTILITIES", "Utilities"),
}


@dataclass
class ParsedIntent:
    intent: str
    amount: Optional[Decimal]
    merchant_name: Optional[str]
    category_code: Optional[str]
    asks_emi: bool = False
    asks_upi_vs_debit: bool = False


def parse_purchase_intent(message: str) -> ParsedIntent:
    """Deterministic NLP parser for Indian purchase queries."""
    text = message.lower().strip()

    # Extract INR amount (supports ₹25,000, Rs 5000, 12k, 25000)
    amount: Optional[Decimal] = None
    k_match = re.search(r"(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*k\b", text)
    num_match = re.search(r"(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)", text)
    if k_match:
        amount = Decimal(k_match.group(1)) * Decimal("1000")
    elif num_match:
        cleaned = num_match.group(1).replace(",", "")
        try:
            val = Decimal(cleaned)
            if val > 0:
                amount = val
        except Exception:
            amount = None

    merchant_name: Optional[str] = None
    for m in KNOWN_MERCHANTS:
        if m in text:
            merchant_name = m.title() if m != "irctc" else "IRCTC"
            break

    category_code: Optional[str] = None
    for kw, (code, _) in CATEGORY_KEYWORDS.items():
        if kw in text:
            category_code = code
            break

    asks_emi = "emi" in text
    asks_upi_vs_debit = ("upi" in text and "debit" in text) or "upi better" in text

    intent = "emi_evaluation" if asks_emi else ("compare_methods" if asks_upi_vs_debit else "payment_recommendation")
    if amount is None and not merchant_name and not category_code:
        intent = "general_guidance"

    return ParsedIntent(
        intent=intent,
        amount=amount,
        merchant_name=merchant_name,
        category_code=category_code,
        asks_emi=asks_emi,
        asks_upi_vs_debit=asks_upi_vs_debit,
    )


class SmartPaymentAssistant:
    """
    Hybrid AI + Deterministic Financial Assistant.
    All numeric benefits come strictly from RecommendationEngine.
    """

    def __init__(self, db: AsyncSession):
        self.db = db
        self.engine = RecommendationEngine(db)
        self.router = MultiModelRouter(db)

    async def respond(
        self,
        message: str,
        user_payment_methods: list[PaymentMethod],
        is_minor: bool = False,
    ) -> tuple[str, str, list[RecommendationResult]]:
        parsed = parse_purchase_intent(message)
        amount = parsed.amount or Decimal("5000.00")

        if parsed.intent == "general_guidance" and parsed.amount is None:
            reply = (
                "Ask me about any planned purchase with an amount and merchant or category—for example: "
                "\"Which card should I use for ₹25,000 on Amazon?\" or \"Is UPI better than my debit card for ₹1,500 groceries?\". "
                "Every figure I quote is verified by SmartCard's deterministic calculation engine."
            )
            return reply, parsed.intent, []

        recommendations = await self.engine.calculate_for_purchase(
            amount=amount,
            category_code=parsed.category_code,
            user_payment_methods=user_payment_methods,
            is_minor=is_minor,
            merchant_name_raw=parsed.merchant_name,
        )

        grounded_summary = self._format_grounded_summary(
            amount=amount,
            parsed=parsed,
            recommendations=recommendations,
            amount_inferred=parsed.amount is None,
        )

        # Route through MultiModelRouter when a non-mock authorized provider is configured
        if settings.AI_PROVIDER != "mock":
            routed = await self.router.route_and_generate(
                agent_name="customer_assistance",
                user_prompt=message,
                grounded_facts=grounded_summary,
                complexity="MEDIUM",
                preferred_provider=settings.AI_PROVIDER,
                persist_telemetry=True,
            )
            return routed.text, parsed.intent, recommendations

        return grounded_summary, parsed.intent, recommendations

    def _format_grounded_summary(
        self,
        amount: Decimal,
        parsed: ParsedIntent,
        recommendations: list[RecommendationResult],
        amount_inferred: bool,
    ) -> str:
        if not recommendations:
            return (
                "I do not have enough active offer or payment method data to recommend a specific option yet. "
                "Add your cards or UPI accounts in Smart Wallet for personalised calculations."
            )

        best = recommendations[0]
        target_label = parsed.merchant_name or (parsed.category_code or "this purchase").title()
        lines = []
        if amount_inferred:
            lines.append(
                f"Assuming an example spend of ₹{amount:,.2f} at {target_label} (specify an exact amount for precision):"
            )
        else:
            lines.append(f"For ₹{amount:,.2f} at {target_label}:")

        lines.append(
            f"• **Top Option:** {best.rail_label} — **Net Benefit ₹{best.net_benefit:,.2f}** "
            f"({best.effective_benefit_pct:.2f}%), **Final Payable ₹{best.final_payable_amount:,.2f}**."
        )
        if best.offer:
            lines.append(f"• **Offer:** {best.offer.title} (Confidence: {best.confidence_level.value}).")
        else:
            lines.append(f"• **Confidence:** {best.confidence_level.value} (base reward / rail comparison).")

        if parsed.asks_emi:
            emi_6m = self.engine.calculate_emi_comparison(
                purchase_amount=amount,
                emi_months=6,
                annual_interest_rate=Decimal("15.0"),
                processing_fee=Decimal("199.00"),
                foregone_cashback=best.net_benefit,
            )
            lines.append(f"• **EMI Check (6m @ 15% p.a.):** {emi_6m.recommendation_summary}")

        if len(recommendations) > 1:
            runner = recommendations[1]
            lines.append(
                f"• **Runner-Up:** {runner.rail_label} yields ₹{runner.net_benefit:,.2f} net benefit."
            )

        if best.conditions:
            lines.append(f"• **Key Condition:** {best.conditions[0]}")

        lines.append(f"_Source: {best.data_source}_")
        return "\n".join(lines)
