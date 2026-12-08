"""Bounded, opt-in public educational lookup and current catalog reads."""
from __future__ import annotations

import hashlib
import re
import time
from collections import OrderedDict
from datetime import datetime, timezone
from urllib.parse import urlsplit

import httpx
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.banks import CardProduct
from app.models.offers import Offer, VerificationStatus
from app.services.ai.router import redact_pii
from app.services.intelligence.source_provenance import classify_source_url, SECONDARY

GUIDES = [
    (("upi", "debit"), "UPI transfers money from a linked account through a payment app; debit cards usually draw from the linked account at card checkout. Compare acceptance, fees and eligible discounts. Neither automatically wins.", "https://www.npci.org.in/what-we-do/upi/product-overview"),
    (("emi", "instalment", "installment"), "EMI divides repayment into instalments. Compare total repayment, interest, processing charges, taxes and discounts lost. A no-cost EMI label alone does not establish zero total cost.", "https://www.rbi.org.in/"),
    (("cashback", "reward", "points", "mcc"), "Cashback is a monetary benefit subject to issuer rules. Reward points need a redemption value before comparison with cashback. Check the category, exclusions, minimum spend, caps and expiry.", "https://www.rbi.org.in/"),
    (("credit score", "credit report", "cibil", "utilisation"), "A credit report records credit history. Payment history and borrowing can affect credit decisions. No app can guarantee a score or approval.", "https://www.rbi.org.in/"),
    (("fraud", "scam", "phishing", "otp", "pin", "cvv"), "Never disclose passwords, payment PINs, card security codes or one-time codes. For suspicious payments, contact your bank via its official channel promptly.", "https://www.rbi.org.in/"),
    (("annual fee", "joining fee", "forex", "markup", "surcharge", "gst", "interest"), "Compare complete costs, including fees, applicable taxes, exchange-rate markup and interest. Fee waivers and discounts can be conditional. Consult current issuer terms.", "https://www.rbi.org.in/"),
]
STOP = frozenset("what which who when where why how the a an for is are was were do does of to on in and or can i my me card cards credit debit offer offers current latest tell about explain compare best please".split())
FINANCE = re.compile(r"\b(?:upi|emi|cashback|credit|debit|bank|banking|payment|pay|card|cards|reward|rewards|loan|loans|interest|fees?|forex|mcc|cibil|discount|offers?|gst|fraud|scam|invest|investment|stocks?|crypto|tax|insurance|mortgage|budget|savings|money|rupee|rupees)\b|₹", re.I)
PRIVATE = re.compile(r"(?i)(?:https?://|www\.|@|\b(?:my|our|personal|password|secret|api.key|otp|pin|cvv|account number|card number|address|phone number)\b|\d{6,})")
RESTRICTED = re.compile(r"\b(?:weapon|weapons|firearm|firearms|gun|guns|explosive|explosives|suicide|self.harm|porn|pornography|gambling|betting|casino|alcohol|narcotic|drugs|cocaine|heroin|vape|nicotine|steroids)\b", re.I)
FRESHNESS = re.compile(r"\b(?:today|tomorrow|latest|breaking|right now|live price|current price|this week|this month|weather|score|exchange rate)\b", re.I)
_CACHE: OrderedDict[str, tuple[float, list[dict]]] = OrderedDict()
_next_request = 0.0


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def financial_topic(text: str) -> bool:
    return bool(FINANCE.search(text))


def public_topic(text: str) -> str | None:
    clean = " ".join(text.split())
    redacted, changed = redact_pii(clean)
    if not 3 <= len(clean) <= 180 or changed or PRIVATE.search(redacted) or RESTRICTED.search(redacted):
        return None
    if financial_topic(redacted) or FRESHNESS.search(redacted):
        return None
    return redacted


def guide_for(text: str) -> tuple[str, list[dict]] | None:
    for terms, answer, url in GUIDES:
        if any(re.search(r"\b" + re.escape(term) + r"\b", text.lower()) for term in terms):
            return answer, [{"title": "Official background reference (not checked live)", "url": url, "kind": "reference", "verified_at": None}]
    return None


def _official_url(url: str | None) -> str | None:
    if not url or classify_source_url(url) == SECONDARY:
        return None
    p = urlsplit(url)
    return f"https://{p.netloc}{p.path}"


async def catalog_context(db: AsyncSession, text: str) -> tuple[str, list[dict]]:
    tokens = list(dict.fromkeys(t for t in re.findall(r"[a-zA-Z0-9]{3,}", text.lower()) if t not in STOP))[:8]
    if not tokens:
        return "", []
    now = datetime.now(timezone.utc)
    cards = (await db.execute(select(CardProduct).where(
        CardProduct.is_active.is_(True),
        CardProduct.data_confidence_status == "VERIFIED",
        CardProduct.verified_at.is_not(None),
        or_(CardProduct.effective_from.is_(None), CardProduct.effective_from <= now),
        or_(CardProduct.effective_until.is_(None), CardProduct.effective_until >= now),
        or_(*(CardProduct.name.ilike(f"%{t}%") for t in tokens)),
    ).order_by(CardProduct.verified_at.desc(), CardProduct.name).limit(6))).scalars().all()
    offers = (await db.execute(select(Offer).where(
        Offer.is_active.is_(True), Offer.is_user_submitted.is_(False),
        Offer.verification_status == VerificationStatus.VERIFIED,
        Offer.verified_at.is_not(None),
        Offer.valid_from <= now, Offer.valid_until >= now,
        or_(*(Offer.title.ilike(f"%{t}%") for t in tokens)),
    ).order_by(Offer.verified_at.desc(), Offer.title).limit(6))).scalars().all()
    lines, sources = [], []
    for row in [*cards, *offers]:
        url = _official_url(row.source_url)
        if not url:
            continue
        title = row.name if isinstance(row, CardProduct) else row.title
        checked = row.verified_at.isoformat()
        lines.append(f"• {title} — catalog verification recorded {checked[:10]}.")
        sources.append({"title": title, "url": url, "kind": "catalog", "verified_at": checked})
        if len(sources) >= 4:
            break
    if not lines:
        return "", []
    return ("Relevant catalog records (database read now; issuer terms not rechecked live):\n"
            + "\n".join(lines) + "\nConfirm current eligibility, rates, exclusions and caps with the issuer.", sources)


async def public_lookup(text: str) -> tuple[str, list[dict]]:
    """One fixed-host request; public topic only; bounded cache and backoff."""
    global _next_request
    query = public_topic(text)
    if not query:
        return "Public lookup is limited to non-sensitive educational topics, not personal data, live financial figures or unsafe requests.", []
    key = hashlib.sha256(query.casefold().encode()).hexdigest()
    now = time.monotonic()
    cached = _CACHE.get(key)
    if cached and now - cached[0] < 300:
        _CACHE.move_to_end(key)
        records = cached[1]
    else:
        if now < _next_request:
            return "Public reference service is temporarily throttled. No new information was fetched.", []
        _next_request = now + 1
        try:
            async with httpx.AsyncClient(timeout=4.0, follow_redirects=False, trust_env=False) as client:
                response = await client.get("https://en.wikipedia.org/w/api.php",
                    headers={"User-Agent": "SmartCardAI-Knowledge/1.0 (https://github.com/Akshith1560/SmartCard-AI)"},
                    params={"action": "query", "generator": "search", "gsrsearch": query, "gsrnamespace": 0,
                            "gsrlimit": 2, "prop": "extracts|info", "inprop": "url", "exintro": 1,
                            "explaintext": 1, "exchars": 350, "exlimit": 2, "format": "json", "formatversion": 2, "maxlag": 5})
                if response.status_code in (429, 503):
                    _next_request = time.monotonic() + 60
                    return "Public reference service is rate-limited. No external answer was retrieved.", []
                if response.status_code != 200 or len(response.content) > 200_000:
                    return "Public reference service is unavailable. No external answer was retrieved.", []
                data = response.json()
                if data.get("error"):
                    _next_request = time.monotonic() + 60
                    return "Public reference service is temporarily unavailable. No external answer was retrieved.", []
                pages = data.get("query", {}).get("pages", [])
                if not isinstance(pages, list):
                    return "Public reference response could not be read.", []
            records = []
            retrieved = timestamp()
            for page in sorted(pages, key=lambda p: p.get("index", 999)):
                title = str(page.get("title", ""))[:180]
                extract = " ".join(str(page.get("extract", "")).split())[:350]
                pageid = page.get("pageid")
                if not title or not extract or not isinstance(pageid, int) or pageid <= 0 or RESTRICTED.search(title + " " + extract):
                    continue
                records.append({"title": title, "url": f"https://en.wikipedia.org/?curid={pageid}",
                                "kind": "public_reference", "verified_at": None, "retrieved_at": retrieved, "extract": extract})
            if records:
                _CACHE[key] = (time.monotonic(), records)
                _CACHE.move_to_end(key)
                while len(_CACHE) > 128:
                    _CACHE.popitem(last=False)
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            return "Public reference service is unavailable. No external answer was retrieved.", []
    if not records:
        return "I couldn't find a suitable public reference. Try a shorter educational topic.", []
    reply = ["Public reference excerpts (Wikipedia, CC BY-SA; not independently verified or a live news feed):"]
    for record in records:
        reply.append(f"{record['title']}: {record['extract']}")
    return "\n\n".join(reply), [{k: v for k, v in r.items() if k != "extract"} for r in records]
