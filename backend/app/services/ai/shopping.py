"""Separate product selection from payment optimization.

Shopping evidence is limited to manufacturer references; no live price/stock feed
is configured. Never promote a seeded price to a current quote.
"""
from __future__ import annotations

import re
from decimal import Decimal

from app.services.ai.knowledge import RESTRICTED

_PRODUCT = {
    "smartphone": r"\b(?:smartphones?|mobile phones?|mobiles?|phones?|iphones?)\b",
    "laptop": r"\b(?:laptops?|notebooks?|chromebooks?)\b",
    "tablet": r"\b(?:tablets?|ipads?)\b",
    "headphones": r"\b(?:headphones?|earphones?|earbuds?|headsets?)\b",
    "television": r"\b(?:tv|tvs|televisions?)\b",
    "camera": r"\b(?:cameras?)\b",
    "appliance": r"\b(?:refrigerators?|fridges?|washing machines?|air conditioners?|microwaves?)\b",
    "computer": r"\b(?:computers?|desktops?|monitors?|ssds?)\b",
    "general product": r"\b(?:shoes?|backpacks?|bags?|books?|guitars?|keyboards?|watches?|bicycles?)\b",
}
_PAYMENT = re.compile(r"\b(?:which (?:credit |debit )?card|best (?:credit |debit )?card|payment methods?|how (?:should|can|do) i pay|pay (?:with|using|via|by)|upi|emi|cashback|bank discounts?|credit cards?|debit cards?|reward points|checkout)\b", re.I)
_SELECTION = re.compile(r"\b(?:best|recommend(?:ation|ations)?|suggest|which|compare|versus|vs|worth buying|should i buy|good|options|shortlist|buying guide|under|budget)\b", re.I)
_BUDGET = re.compile(r"(?:₹|\brs\.?\s*|\binr\s*|\b(?:under|below|within|budget(?: of)?|for|around|up to)\s+)\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(k\b)?", re.I)
_SHORT_BUDGET = re.compile(r"\b(\d+(?:\.\d+)?)\s*k\b", re.I)
_FOLLOW = re.compile(r"^(?:what about|how about|and|instead|under|below|within|for|around|up to|budget)\b", re.I)
_DEFINITION = re.compile(r"^(?:what is|what are|define|explain|how does|why)\b", re.I)
_PRIORITIES = {
    "smartphone": "camera quality, gaming performance, battery life, software updates, display and everyday reliability",
    "laptop": "processor, RAM, storage, battery life, display, warranty and your workloads",
    "tablet": "display, software support, stylus compatibility, battery and storage",
    "headphones": "comfort, noise cancellation, sound quality, microphone, battery and warranty",
    "television": "screen size, viewing distance, panel quality, HDR and warranty",
    "camera": "lens ecosystem, autofocus, sensor, video features and total kit cost",
    "appliance": "capacity, energy efficiency, maintenance, warranty and service support",
    "computer": "compatibility, performance for your workload, reliability and warranty",
    "general product": "intended use, durability, specifications, warranty and total cost",
}
# Source pages checked on 2026-12-08. Prices below are not guaranteed current
# and are deliberately not used as a payment-engine input.
_PHONE_REFERENCES = (
    ("OnePlus Nord CE4", "Manufacturer store listed a ₹22,999 minimum for the referenced variant; 5,500 mAh battery and 100W charging. Older model; confirm availability and remaining software support.", "https://www.oneplus.in/oneplus-nord-ce4-5g?sku=5011110020", Decimal("22999")),
    ("Motorola moto g96 5G", "Manufacturer catalog snapshot showed ₹18,999 for the 8/128 GB version. The captured page may be dated; check today's listing and specifications.", "https://www.motorola.in/smartphones/", Decimal("18999")),
)
_PHONE_STORES = (
    ("OnePlus India phone catalog", "https://www.oneplus.in/phone"),
    ("Motorola India smartphone catalog", "https://www.motorola.in/smartphones/"),
    ("Samsung India Galaxy M catalog", "https://www.samsung.com/in/smartphones/galaxy-m/"),
)


def _product(message: str) -> str | None:
    return next((label for label, pattern in _PRODUCT.items() if re.search(pattern, message, re.I)), None)


def _budget(message: str) -> Decimal | None:
    match = _BUDGET.search(message)
    short = _SHORT_BUDGET.search(message)
    if match:
        amount = Decimal(match.group(1).replace(",", "")) * (1000 if match.group(2) else 1)
    elif short:
        amount = Decimal(short.group(1)) * 1000
    else:
        return None
    return amount if 0 < amount <= Decimal("10000000") else None


def shopping_intent(message: str, history: list[dict]) -> tuple[str, Decimal | None] | None:
    # Do not turn restricted shopping requests into recommendations.
    if RESTRICTED.search(message) or _PAYMENT.search(message):
        return None
    product = _product(message)
    budget = _budget(message)
    if product and _DEFINITION.search(message) and not _SELECTION.search(message):
        return None
    if product and _SELECTION.search(message):
        return product, budget
    if _FOLLOW.search(message.strip()):
        for turn in reversed(history):
            if turn.get("role") != "user":
                continue
            prior = shopping_intent(turn.get("content", ""), [])
            if prior:
                return product or prior[0], budget or prior[1]
            # Do not reuse a shopping context across an unrelated user question.
            break
    return None


def shopping_guidance(product: str, budget: Decimal | None) -> tuple[str, list[dict]]:
    heading = f"**Choosing a {product}**" + (f" within ₹{budget:,.0f}" if budget is not None else "")
    lines = [heading + ".", "You're asking what to buy, not which payment method to use."]
    sources = []
    if product == "smartphone":
        eligible = [r for r in _PHONE_REFERENCES if budget is not None and r[3] <= budget]
        if eligible:
            lines.append("**Starting shortlist — dated manufacturer reference prices, not verified current deals:**")
            for title, detail, url, _ in eligible:
                lines.append(f"• **{title}:** {detail}")
                sources.append({"title": title + " — manufacturer reference", "url": url, "kind": "shopping_reference"})
        lines.append("I don't have a live all-brand price or stock feed, so I can't establish the best phone available today or guarantee any model is within budget now.")
        for title, url in _PHONE_STORES:
            if url not in {s["url"] for s in sources}:
                sources.append({"title": title, "url": url, "kind": "shopping_reference"})
        lines.append("For an all-rounder, prioritize reliable software support, good battery life, a capable camera and balanced sustained performance over a single headline spec.")
    else:
        lines.append("I don't have a verified current product inventory for this category. I can help compare named models and the specifications or prices you supply.")
    lines.append(f"**What matters most?** { _PRIORITIES[product].capitalize() }. Tell me your priorities or the models you're considering. After choosing the product, I can compare payment options using its actual checkout price.")
    return "\n\n".join(lines), sources
