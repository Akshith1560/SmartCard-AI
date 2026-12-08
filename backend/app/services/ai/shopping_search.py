"""Opt-in SerpApi adapter for public, ordinary product categories.

No user text, wallet data, account identifiers or conversation history is sent.
No fixture fallback. Results are provider observations, not guaranteed stock.
"""
from __future__ import annotations

import logging
import re
import time
from collections import OrderedDict
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit

import httpx

from app.core.config import settings
from app.services.ai.knowledge import RESTRICTED, timestamp


class _ProviderCredentialFilter(logging.Filter):
    """httpx INFO records include request URLs. Drop credential-bearing provider records."""
    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage().lower()
        return not ("serpapi.com" in message and "api_key=" in message)


logging.getLogger("httpx").addFilter(_ProviderCredentialFilter())

# Fixed query vocabulary: never proxy arbitrary user text or restricted goods.
PRODUCTS = {
    "smartphone": "new smartphone",
    "laptop": "new laptop computer",
    "tablet": "new tablet computer",
    "headphones": "headphones",
    "television": "television",
    "camera": "digital camera",
    "appliance": "home appliance",
    "computer": "desktop computer",
}
RETAILERS = frozenset({"amazon.in", "flipkart.com", "croma.com", "reliancedigital.in",
                       "samsung.com", "oneplus.in", "motorola.in", "mi.com", "realme.com",
                       "vivo.com", "oppo.com", "apple.com", "lenovo.com", "hp.com", "dell.com",
                       "tatacliq.com", "vijaysales.com", "asus.com", "acer.com"})
BLOCKED = re.compile(r"\b(?:toy gun|knife|knives|blade|pepper spray|taser|airgun|airsoft|fireworks|tobacco|whisky|vodka|beer|wine|liquor|cannabis|marijuana|vaporizer|adult toy|sex toy|betting|casino|refurbished|renewed|used|second.hand|case only|screen protector|tempered glass|replacement screen|back cover|dummy|replica|accessory|accessories|down payment|monthly installment)\b", re.I)
_CACHE: OrderedDict[tuple[str, str], tuple[float, str, list[dict]]] = OrderedDict()
_day = ""
_count = 0
_next_request = 0.0


def _link(raw: object) -> str | None:
    if not isinstance(raw, str) or len(raw) > 2048 or any(c.isspace() or ord(c) < 32 for c in raw) or "\\" in raw:
        return None
    try:
        p = urlsplit(raw)
        host = (p.hostname or "").lower()
        if p.scheme != "https" or p.username or p.password or p.port not in (None, 443):
            return None
        if not any(host == d or host.endswith("." + d) for d in RETAILERS):
            return None
        if not p.path or p.path == "/":
            return None
        # Remove query and fragment to avoid tracking and query-controlled redirects.
        return f"https://{host}{p.path}"
    except ValueError:
        return None


async def search_products(product: str, budget: Decimal | None) -> tuple[str, list[dict]] | None:
    global _day, _count, _next_request
    if not settings.ASSISTANT_SHOPPING_SEARCH_ENABLED or not settings.SERPAPI_API_KEY:
        return None
    if product not in PRODUCTS or budget is None or not budget.is_finite() or budget <= 0 or budget > 10_000_000:
        return None
    budget_key = str(budget.quantize(Decimal("1")))
    cache_key = (product, budget_key)
    now = time.monotonic()
    cached = _CACHE.get(cache_key)
    if cached and now - cached[0] < 300:
        _CACHE.move_to_end(cache_key)
        return cached[1], cached[2]
    day = datetime.now(timezone.utc).date().isoformat()
    if day != _day:
        _day, _count = day, 0
    # Local process safety valve, not a shared hard billing limit.
    limit = max(0, min(settings.ASSISTANT_SHOPPING_DAILY_REQUESTS, 100))
    if _count >= limit or now < _next_request:
        return None
    _count += 1
    _next_request = now + 3
    query = f"{PRODUCTS[product]} under INR {budget_key} India"
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=False, trust_env=False) as client:
            response = await client.get("https://serpapi.com/search.json", params={
                "engine": "google_shopping", "q": query, "gl": "in", "hl": "en",
                "google_domain": "google.co.in", "api_key": settings.SERPAPI_API_KEY,
            })
            if response.status_code in (429, 503):
                _next_request = time.monotonic() + 60
            if response.status_code != 200 or len(response.content) > 1_000_000:
                return None
            data = response.json()
            if data.get("error") or data.get("search_metadata", {}).get("status") != "Success":
                return None
            results = data.get("shopping_results", [])
            if not isinstance(results, list):
                return None
    except (httpx.HTTPError, ValueError, TypeError, AttributeError):
        # Never log provider exceptions or URLs: query strings contain credentials.
        return None

    retrieved = timestamp()
    seen = set()
    lines = []
    sources = []
    for row in results[:40]:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title", "")).split())[:180]
        seller = " ".join(str(row.get("source", "")).split())[:90]
        raw_price = str(row.get("price", ""))
        if not title or not seller or RESTRICTED.search(title) or BLOCKED.search(title):
            continue
        if row.get("second_hand_condition") or not re.fullmatch(r"\s*(?:₹|INR|Rs\.?)\s*\d[\d,]*(?:\.\d{1,2})?\s*", raw_price, re.I):
            continue
        try:
            price = Decimal(str(row.get("extracted_price")))
            displayed = Decimal(re.sub(r"[^\d.]", "", raw_price))
            if not price.is_finite() or price != displayed or price <= 0 or price > budget:
                continue
        except (InvalidOperation, ValueError, TypeError):
            continue
        url = _link(row.get("product_link"))
        if not url or url in seen:
            continue
        seen.add(url)
        lines.append(f"• **{title}:** ₹{price:,.2f} — {seller}")
        sources.append({"title": f"{title} — {seller}", "url": url,
                        "kind": "shopping_search_result", "retrieved_at": retrieved})
        if len(lines) == 5:
            break
    if not lines:
        return None
    reply = ("**Shopping search results within your stated budget (India)**\n\n"
             + "\n".join(lines)
             + "\n\nPrices are search-provider observations and may be cached or changed at checkout. "
               "Stock, seller trust, exact variants, delivery charges and product quality are not verified. "
               "This is a shortlist, not a definitive ranking. Check the retailer and manufacturer before buying.")
    _CACHE[cache_key] = (time.monotonic(), reply, sources)
    _CACHE.move_to_end(cache_key)
    while len(_CACHE) > 128:
        _CACHE.popitem(last=False)
    return reply, sources
