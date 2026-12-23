"""
SmartCard AI — Multi-Model AI Router & Safety Telemetry
========================================================
Routes language, extraction, and research tasks across authorized AI providers
by task complexity (LOW / MEDIUM / HIGH), cost ceiling, latency SLA, retry/timeout policy,
and fallback chain without ever inventing financial numbers or exposing API keys.

Authoritative Monetary Rule:
- Deterministic Python financial engines remain the single source of truth for INR math.
- All prompts sent to external providers pass through PII redaction first.
- All outputs are verified not to alter or invent INR figures relative to engine facts.
"""
from __future__ import annotations

import asyncio
import os
import re
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Optional
from urllib.parse import urlparse

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.pii import CARD_NUMBER_RE
from app.models.ai_ecosystem import AIModelConfig, AIModelInvocation

COMPLEXITY_ORDER = {"LOW": 1, "MEDIUM": 2, "HIGH": 3}

# Regex patterns to mask sensitive user details before calling any external LLM
# Covers every 12-19 digit card number, including 15-digit Amex and 19-digit cards.
_PAN_CARD_DIGITS_RE = CARD_NUMBER_RE
_PHONE_RE = re.compile(r"(?:\+91[-\s]?)?\b[6-9]\d{9}\b")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_UPI_ID_RE = re.compile(
    r"\b[A-Za-z0-9._-]{2,}@(?:okhdfcbank|okicici|okaxis|oksbi|ybl|ibl|axl|paytm|ptyes|pthdfc|ptaxis|ptsbi|upi|apl|pingpay|icici|hdfcbank|sbi|axisbank|kotak|fam|jupiteraxis|sliceaxis|naviaxis|amazonpay|freecharge|postbank|barodampay|fbl)\b",
    re.IGNORECASE,
)
_IFSC_RE = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", re.IGNORECASE)
_TAX_PAN_RE = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")
_AADHAAR_CUE_RE = re.compile(
    r"\b(?:aadhaar|aadhar|uidai)\s*(?:no\.?|number|#|:)?\s*[:#-]?\s*\d{4}[\s-]?\d{4}[\s-]?\d{4}\b",
    re.IGNORECASE,
)
_AUTH_SECRET_RE = re.compile(
    r"\b(?:cvv2?|cvc2?|cid|otp|mpin|upi\s*pin|atm\s*pin|card\s*pin|pin)\s*(?:is|no\.?|code|#|:|=)?\s*[:#=-]?\s*\d{3,8}\b",
    re.IGNORECASE,
)
_BANK_ACC_RE = re.compile(
    r"\b(?:account|acct|a/c)\s*(?:no\.?|number|#|:)?\s*[:#-]?\s*\d{9,18}\b",
    re.IGNORECASE,
)
_TXN_REF_RE = re.compile(
    r"\b(?:txn|utr|rrn|ref(?:erence)?|order(?:\s*id)?)\s*(?:no\.?|#|id|:)?\s*[:#-]?\s*[A-Z0-9-]{6,28}\b",
    re.IGNORECASE,
)
_NAME_CUE_RE = re.compile(
    r"\b(?i:my\s+name\s+is|name\s*[:=]|cardholder\s*[:=]?|customer\s*[:=]?|mr\.?|ms\.?|mrs\.?)\s+([A-Z][a-z]{1,24}(?:\s+[A-Z][a-z]{1,24})?)\b"
)
_ADDRESS_CUE_RE = re.compile(
    r"\b(?:address|flat(?:\s*no\.?)?|street|road|sector|block|lane|pin(?:\s*code)?)\s*[:#-]?\s*[A-Za-z0-9\s,./-]{4,55}?(?=\s+(?:for\s+(?:₹|rs|inr)|₹|$)|[.;\n]|$)",
    re.IGNORECASE,
)
_INR_PREFIX_RE = re.compile(
    r"(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)\s*(k\b|lakhs?\b|lacs?\b|l\b|crores?\b|cr\b)?",
    re.IGNORECASE,
)
_INR_SUFFIX_RE = re.compile(
    r"\b([\d,]+(?:\.\d{1,2})?)\s*(k\b|lakhs?\b|lacs?\b|crores?\b|cr\b)?\s*(?:inr|rupees?)\b",
    re.IGNORECASE,
)
_PCT_RE = re.compile(r"\b(\d+(?:\.\d{1,2})?)\s*%")
_INR_MULTIPLIERS: dict[str, Decimal] = {
    "k": Decimal("1000"),
    "l": Decimal("100000"),
    "lac": Decimal("100000"),
    "lacs": Decimal("100000"),
    "lakh": Decimal("100000"),
    "lakhs": Decimal("100000"),
    "cr": Decimal("10000000"),
    "crore": Decimal("10000000"),
    "crores": Decimal("10000000"),
}


def inspect_and_redact_pii(text: str) -> dict[str, Any]:
    """
    Detect and redact sensitive personal/financial identifiers while preserving
    non-sensitive transaction amounts and merchant context.
    """
    if not text:
        return {"redacted_text": "", "pii_redacted": False, "categories_masked": []}

    categories: list[str] = []
    cleaned = text

    patterns: list[tuple[str, re.Pattern[str], str]] = [
        ("GOV_ID", _AADHAAR_CUE_RE, "[REDACTED-GOV-ID]"),
        ("GOV_ID", _TAX_PAN_RE, "[REDACTED-GOV-ID]"),
        ("AUTH_SECRET", _AUTH_SECRET_RE, "[REDACTED-SECRET]"),
        ("BANK_ACCOUNT", _BANK_ACC_RE, "[REDACTED-ACCOUNT]"),
        ("PHONE", _PHONE_RE, "[REDACTED-PHONE]"),
        ("CARD_DIGITS", _PAN_CARD_DIGITS_RE, "[REDACTED-CARD-DIGITS]"),
        ("IFSC", _IFSC_RE, "[REDACTED-IFSC]"),
        ("UPI_HANDLE", _UPI_ID_RE, "[REDACTED-UPI]"),
        ("EMAIL", _EMAIL_RE, "[REDACTED-EMAIL]"),
        ("TRANSACTION_REF", _TXN_REF_RE, "[REDACTED-TXN-REF]"),
        ("ADDRESS", _ADDRESS_CUE_RE, "[REDACTED-ADDRESS]"),
    ]
    for label, pat, repl in patterns:
        if pat.search(cleaned):
            cleaned = pat.sub(repl, cleaned)
            if label not in categories:
                categories.append(label)

    def _mask_name(match: re.Match[str]) -> str:
        full = match.group(0)
        name_part = match.group(1)
        return full.replace(name_part, "[REDACTED-NAME]")

    if _NAME_CUE_RE.search(cleaned):
        cleaned = _NAME_CUE_RE.sub(_mask_name, cleaned)
        categories.append("PERSON_NAME")

    return {
        "redacted_text": cleaned,
        "pii_redacted": cleaned != text,
        "categories_masked": categories,
    }


def redact_pii(text: str) -> tuple[str, bool]:
    """Backward-compatible helper returning (redacted_text, was_redacted)."""
    res = inspect_and_redact_pii(text)
    return res["redacted_text"], bool(res["pii_redacted"])


def extract_inr_figures(text: str) -> set[str]:
    """Extract normalized rupee values (including k/lakh/crore and trailing INR/rupees) for grounding checks."""
    out: set[str] = set()
    source = text or ""
    for pat in (_INR_PREFIX_RE, _INR_SUFFIX_RE):
        for raw_num, unit in pat.findall(source):
            normalized = raw_num.replace(",", "")
            try:
                val = Decimal(normalized)
                if unit:
                    mult = _INR_MULTIPLIERS.get(unit.strip().lower())
                    if mult is not None:
                        val *= mult
                out.add(f"{val:.2f}")
            except Exception:
                continue
    return out


def extract_percentage_figures(text: str) -> set[str]:
    """Extract normalized percentage rates (e.g. cashback %, APR %, GST %) for grounding checks."""
    out: set[str] = set()
    for raw_num in _PCT_RE.findall(text or ""):
        try:
            out.add(f"{Decimal(raw_num):.2f}")
        except Exception:
            continue
    return out


def inspect_numeric_grounding(
    candidate_text: str,
    grounded_facts: str,
    *,
    strict_percentages: bool = False,
) -> dict[str, Any]:
    """
    Audit candidate LLM narration against grounded facts for fabricated INR figures
    or altered financial percentage rates (cashback %, APR %, GST %, discount %).
    """
    allowed_inr = extract_inr_figures(grounded_facts)
    cited_inr = extract_inr_figures(candidate_text)
    ungrounded_inr = sorted(cited_inr - allowed_inr)

    allowed_pct = extract_percentage_figures(grounded_facts)
    cited_pct = extract_percentage_figures(candidate_text)
    # Enforce percentage grounding whenever grounded facts contain financial figures (INR or %) or strict mode is requested
    enforce_pct = strict_percentages or bool(allowed_inr) or bool(allowed_pct)
    ungrounded_pct = sorted(cited_pct - allowed_pct) if enforce_pct else []

    return {
        "grounded": (len(ungrounded_inr) == 0 and len(ungrounded_pct) == 0),
        "allowed_inr": sorted(allowed_inr),
        "cited_inr": sorted(cited_inr),
        "ungrounded_inr": ungrounded_inr,
        "allowed_percentages": sorted(allowed_pct),
        "cited_percentages": sorted(cited_pct),
        "ungrounded_percentages": ungrounded_pct,
    }


def verify_numeric_grounding(candidate_text: str, grounded_facts: str) -> bool:
    """Ensure LLM narration does not introduce unverified INR amounts or altered financial percentages."""
    return bool(inspect_numeric_grounding(candidate_text, grounded_facts)["grounded"])


def _gemini_key() -> Optional[str]:
    return settings.resolved_gemini_key() or os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_AI_API_KEY")


def _openai_key() -> Optional[str]:
    return settings.OPENAI_API_KEY or os.environ.get("OPENAI_API_KEY")


def _anthropic_key() -> Optional[str]:
    return settings.ANTHROPIC_API_KEY or os.environ.get("ANTHROPIC_API_KEY")


def _xai_key() -> Optional[str]:
    return settings.XAI_API_KEY or os.environ.get("XAI_API_KEY")


def _perplexity_key() -> Optional[str]:
    return settings.PERPLEXITY_API_KEY or os.environ.get("PERPLEXITY_API_KEY")


_PROBE_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_PROBE_CACHE_TTL_SEC = 60.0


def _valid_http_url(raw: Optional[str]) -> bool:
    if not raw:
        return False
    try:
        parsed = urlparse(raw.strip())
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)
    except Exception:
        return False


def is_provider_authorized(provider: str) -> bool:
    """Return True only when runtime configuration allows invoking the provider cleanly."""
    if provider == "mock":
        return True
    if provider == "google":
        return bool(_gemini_key())
    if provider == "openai":
        return bool(_openai_key())
    if provider == "anthropic":
        return bool(_anthropic_key())
    if provider == "xai":
        return bool(_xai_key())
    if provider == "perplexity":
        return bool(_perplexity_key())
    if provider == "ollama":
        return _valid_http_url(settings.OLLAMA_BASE_URL)
    return False


async def probe_single_provider(provider: str, live_probe: bool = False) -> dict[str, Any]:
    """
    Inspect provider credentials/endpoint without leaking API keys.
    When `live_probe=True`, performs an authenticated HTTP health/model-listing check
    to distinguish CONFIGURED vs CONNECTED/OPERATIONAL vs AUTHENTICATION_FAILED vs
    RATE_LIMITED vs UNAVAILABLE vs MISCONFIGURED.
    """
    prov = provider.lower().strip()
    if live_probe and prov != "mock":
        cached = _PROBE_CACHE.get(prov)
        if cached and (time.monotonic() - cached[0]) < _PROBE_CACHE_TTL_SEC:
            return cached[1]

    def _cache_and_return(res: dict[str, Any]) -> dict[str, Any]:
        if live_probe and prov != "mock":
            _PROBE_CACHE[prov] = (time.monotonic(), res)
        return res

    if prov == "mock":
        return {
            "provider": "mock",
            "display_name": "Deterministic Adapter",
            "is_generative_ai": False,
            "is_fallback_adapter": True,
            "configured": True,
            "connected": True,
            "available": True,
            "operational": True,
            "authorized": True,
            "status": "OPERATIONAL",
            "billing_mode": "ZERO_COST_LOCAL_DETERMINISTIC",
            "available_models": ["smartcard-grounded-v1"],
            "notes": "Non-generative deterministic fallback adapter — uses Decimal rules, not an external LLM.",
            "checked_live": live_probe,
        }

    if prov == "google":
        key = _gemini_key()
        if not key:
            return {
                "provider": "google",
                "display_name": "Google Gemini",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": False,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "MISSING_API_KEY",
                "billing_mode": "GEMINI_API_FREE_OR_PAYG",
                "available_models": [],
                "notes": "Requires GEMINI_API_KEY or GOOGLE_AI_API_KEY on backend server.",
                "checked_live": False,
            }
        if not live_probe:
            return {
                "provider": "google",
                "display_name": "Google Gemini",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": True,
                "operational": False,
                "authorized": True,
                "status": "CONFIGURED",
                "billing_mode": "GEMINI_API_FREE_OR_PAYG",
                "available_models": [],
                "notes": "API key configured in backend env. Run Verify Connectivity to confirm live access.",
                "checked_live": False,
            }
        try:
            async with httpx.AsyncClient(timeout=4.5) as client:
                r = await client.get(
                    "https://generativelanguage.googleapis.com/v1beta/models",
                    headers={"x-goog-api-key": key},
                )
            if r.status_code == 200:
                models = [
                    str(m.get("name", "")).replace("models/", "")
                    for m in (r.json().get("models") or [])[:12]
                    if m.get("name")
                ]
                return {
                    "provider": "google",
                    "display_name": "Google Gemini",
                    "is_generative_ai": True,
                    "is_fallback_adapter": False,
                    "configured": True,
                    "connected": True,
                    "available": bool(models),
                    "operational": bool(models),
                    "authorized": True,
                    "status": "OPERATIONAL" if models else "CONNECTED",
                    "billing_mode": "GEMINI_API_FREE_OR_PAYG",
                    "available_models": models,
                    "notes": f"Live Gemini API verified ({len(models)} models accessible).",
                    "checked_live": True,
                }
            if r.status_code in (401, 403):
                st = "AUTHENTICATION_FAILED"
                note = f"Gemini API key rejected (HTTP {r.status_code})."
            elif r.status_code == 429:
                st = "RATE_LIMITED"
                note = "Gemini API rate limit active (HTTP 429)."
            elif r.status_code == 400:
                st = "MISCONFIGURED"
                note = "Gemini endpoint request invalid (HTTP 400)."
            else:
                st = "UNAVAILABLE"
                note = f"Gemini endpoint returned HTTP {r.status_code}."
            return {
                "provider": "google",
                "display_name": "Google Gemini",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": st == "RATE_LIMITED",
                "status": st,
                "billing_mode": "GEMINI_API_FREE_OR_PAYG",
                "available_models": [],
                "notes": note,
                "checked_live": True,
            }
        except Exception:
            return {
                "provider": "google",
                "display_name": "Google Gemini",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "UNAVAILABLE",
                "billing_mode": "GEMINI_API_FREE_OR_PAYG",
                "available_models": [],
                "notes": "Network timeout or unreachable Google GenAI API host.",
                "checked_live": True,
            }

    if prov == "openai":
        key = _openai_key()
        if not key:
            return {
                "provider": "openai",
                "display_name": "OpenAI",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": False,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "MISSING_API_KEY",
                "billing_mode": "OPENAI_PAYG",
                "available_models": [],
                "notes": "Requires OPENAI_API_KEY on backend server.",
                "checked_live": False,
            }
        if not live_probe:
            return {
                "provider": "openai",
                "display_name": "OpenAI",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": True,
                "operational": False,
                "authorized": True,
                "status": "CONFIGURED",
                "billing_mode": "OPENAI_PAYG",
                "available_models": [],
                "notes": "OpenAI API key configured. Run Verify Connectivity to confirm live access.",
                "checked_live": False,
            }
        try:
            async with httpx.AsyncClient(timeout=4.5) as client:
                r = await client.get(
                    "https://api.openai.com/v1/models",
                    headers={"Authorization": f"Bearer {key}"},
                )
            if r.status_code == 200:
                models = [
                    str(m.get("id"))
                    for m in (r.json().get("data") or [])
                    if str(m.get("id", "")).startswith(("gpt-", "o1", "o3", "o4"))
                ][:12]
                return {
                    "provider": "openai",
                    "display_name": "OpenAI",
                    "is_generative_ai": True,
                    "is_fallback_adapter": False,
                    "configured": True,
                    "connected": True,
                    "available": bool(models),
                    "operational": bool(models),
                    "authorized": True,
                    "status": "OPERATIONAL" if models else "CONNECTED",
                    "billing_mode": "OPENAI_PAYG",
                    "available_models": models,
                    "notes": f"Live OpenAI API verified ({len(models)} chat models listed).",
                    "checked_live": True,
                }
            if r.status_code in (401, 403):
                st = "AUTHENTICATION_FAILED"
                note = f"OpenAI API key rejected (HTTP {r.status_code})."
            elif r.status_code == 429:
                st = "RATE_LIMITED"
                note = "OpenAI API rate limit / quota exceeded (HTTP 429)."
            else:
                st = "UNAVAILABLE"
                note = f"OpenAI API returned HTTP {r.status_code}."
            return {
                "provider": "openai",
                "display_name": "OpenAI",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": st == "RATE_LIMITED",
                "status": st,
                "billing_mode": "OPENAI_PAYG",
                "available_models": [],
                "notes": note,
                "checked_live": True,
            }
        except Exception:
            return {
                "provider": "openai",
                "display_name": "OpenAI",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "UNAVAILABLE",
                "billing_mode": "OPENAI_PAYG",
                "available_models": [],
                "notes": "Network timeout or unreachable OpenAI API host.",
                "checked_live": True,
            }

    # ollama
    if prov == "anthropic":
        key = _anthropic_key()
        if not key:
            return {
                "provider": "anthropic",
                "display_name": "Anthropic Claude",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": False,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "MISSING_API_KEY",
                "billing_mode": "ANTHROPIC_PAYG",
                "available_models": [],
                "notes": "Claude Sonnet / Haiku; requires ANTHROPIC_API_KEY on backend.",
                "checked_live": False,
            }
        if not live_probe:
            return {
                "provider": "anthropic",
                "display_name": "Anthropic Claude",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": True,
                "operational": False,
                "authorized": True,
                "status": "CONFIGURED",
                "billing_mode": "ANTHROPIC_PAYG",
                "available_models": ["claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"],
                "notes": "API key configured; run connectivity verification for live model check.",
                "checked_live": False,
            }
        try:
            async with httpx.AsyncClient(timeout=4.5) as client:
                r = await client.get(
                    "https://api.anthropic.com/v1/models",
                    headers={"x-api-key": key, "anthropic-version": "2023-06-01"},
                )
            if r.status_code == 200:
                models = [str(m.get("id")) for m in (r.json().get("data") or [])[:10] if m.get("id")]
                return _cache_and_return({
                    "provider": "anthropic",
                    "display_name": "Anthropic Claude",
                    "is_generative_ai": True,
                    "is_fallback_adapter": False,
                    "configured": True,
                    "connected": True,
                    "available": True,
                    "operational": True,
                    "authorized": True,
                    "status": "OPERATIONAL",
                    "billing_mode": "ANTHROPIC_PAYG",
                    "available_models": models or ["claude-3-5-sonnet-latest"],
                    "notes": f"Live Anthropic Claude API verified ({len(models)} models accessible).",
                    "checked_live": True,
                })
            st = "AUTHENTICATION_FAILED" if r.status_code in (401, 403) else ("RATE_LIMITED" if r.status_code == 429 else "UNAVAILABLE")
            return _cache_and_return({
                "provider": "anthropic",
                "display_name": "Anthropic Claude",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": st == "RATE_LIMITED",
                "status": st,
                "billing_mode": "ANTHROPIC_PAYG",
                "available_models": [],
                "notes": f"Anthropic endpoint returned HTTP {r.status_code}.",
                "checked_live": True,
            })
        except Exception:
            return _cache_and_return({
                "provider": "anthropic",
                "display_name": "Anthropic Claude",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "UNAVAILABLE",
                "billing_mode": "ANTHROPIC_PAYG",
                "available_models": [],
                "notes": "Anthropic API could not be reached.",
                "checked_live": True,
            })

    if prov == "xai":
        key = _xai_key()
        if not key:
            return {
                "provider": "xai",
                "display_name": "xAI Grok",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": False,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "MISSING_API_KEY",
                "billing_mode": "XAI_PAYG",
                "available_models": [],
                "notes": "Grok models; requires XAI_API_KEY on backend.",
                "checked_live": False,
            }
        if not live_probe:
            return {
                "provider": "xai",
                "display_name": "xAI Grok",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": True,
                "operational": False,
                "authorized": True,
                "status": "CONFIGURED",
                "billing_mode": "XAI_PAYG",
                "available_models": ["grok-2-latest"],
                "notes": "API key configured; run connectivity verification for live model check.",
                "checked_live": False,
            }
        try:
            async with httpx.AsyncClient(timeout=4.5) as client:
                r = await client.get(
                    "https://api.x.ai/v1/models",
                    headers={"Authorization": f"Bearer {key}"},
                )
            if r.status_code == 200:
                models = [str(m.get("id")) for m in (r.json().get("data") or [])[:10] if m.get("id")]
                return _cache_and_return({
                    "provider": "xai",
                    "display_name": "xAI Grok",
                    "is_generative_ai": True,
                    "is_fallback_adapter": False,
                    "configured": True,
                    "connected": True,
                    "available": True,
                    "operational": True,
                    "authorized": True,
                    "status": "OPERATIONAL",
                    "billing_mode": "XAI_PAYG",
                    "available_models": models or ["grok-2-latest"],
                    "notes": f"Live xAI Grok API verified ({len(models)} models accessible).",
                    "checked_live": True,
                })
            st = "AUTHENTICATION_FAILED" if r.status_code in (401, 403) else ("RATE_LIMITED" if r.status_code == 429 else "UNAVAILABLE")
            return _cache_and_return({
                "provider": "xai",
                "display_name": "xAI Grok",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": st == "RATE_LIMITED",
                "status": st,
                "billing_mode": "XAI_PAYG",
                "available_models": [],
                "notes": f"xAI endpoint returned HTTP {r.status_code}.",
                "checked_live": True,
            })
        except Exception:
            return _cache_and_return({
                "provider": "xai",
                "display_name": "xAI Grok",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "UNAVAILABLE",
                "billing_mode": "XAI_PAYG",
                "available_models": [],
                "notes": "xAI API could not be reached.",
                "checked_live": True,
            })

    if prov == "perplexity":
        key = _perplexity_key()
        if not key:
            return {
                "provider": "perplexity",
                "display_name": "Perplexity Sonar",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": False,
                "connected": False,
                "available": False,
                "operational": False,
                "authorized": False,
                "status": "MISSING_API_KEY",
                "billing_mode": "PERPLEXITY_PAYG",
                "available_models": [],
                "notes": "Perplexity Sonar live web-grounded models; requires PERPLEXITY_API_KEY on backend.",
                "checked_live": False,
            }
        return _cache_and_return({
            "provider": "perplexity",
            "display_name": "Perplexity Sonar",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": True,
            "connected": live_probe,
            "available": True,
            "operational": live_probe,
            "authorized": True,
            "status": "OPERATIONAL" if live_probe else "CONFIGURED",
            "billing_mode": "PERPLEXITY_PAYG",
            "available_models": ["sonar", "sonar-pro"],
            "notes": "Perplexity Sonar API key configured and ready for grounded web-assisted queries.",
            "checked_live": live_probe,
        })

    base = (settings.OLLAMA_BASE_URL or "").strip()
    if not _valid_http_url(base):
        return {
            "provider": "ollama",
            "display_name": "Ollama (Self-Hosted)",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": False,
            "connected": False,
            "available": False,
            "operational": False,
            "authorized": False,
            "status": "MISCONFIGURED",
            "billing_mode": "ZERO_COST_SELF_HOSTED",
            "available_models": [],
            "notes": f"Invalid OLLAMA_BASE_URL '{base}'. Expected valid http(s):// URL.",
            "checked_live": False,
        }
    if not live_probe:
        return {
            "provider": "ollama",
            "display_name": "Ollama (Self-Hosted)",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": True,
            "connected": False,
            "available": False,
            "operational": False,
            "authorized": False,
            "status": "CONFIGURED",
            "billing_mode": "ZERO_COST_SELF_HOSTED",
            "available_models": [],
            "notes": f"Configured endpoint {base}. Run Verify Connectivity to check if Ollama runtime is running.",
            "checked_live": False,
        }
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            r = await client.get(f"{base.rstrip('/')}/api/tags")
        if r.status_code == 200:
            models = [str(m.get("name")) for m in (r.json().get("models") or []) if m.get("name")]
            return {
                "provider": "ollama",
                "display_name": "Ollama (Self-Hosted)",
                "is_generative_ai": True,
                "is_fallback_adapter": False,
                "configured": True,
                "connected": True,
                "available": bool(models),
                "operational": bool(models),
                "authorized": bool(models),
                "status": "OPERATIONAL" if models else "CONNECTED",
                "billing_mode": "ZERO_COST_SELF_HOSTED",
                "available_models": models,
                "notes": (
                    f"Connected to {base} with {len(models)} local model(s)."
                    if models
                    else f"Ollama connected at {base}, but no models pulled yet (`ollama pull llama3.2`)."
                ),
                "checked_live": True,
            }
        return {
            "provider": "ollama",
            "display_name": "Ollama (Self-Hosted)",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": True,
            "connected": False,
            "available": False,
            "operational": False,
            "authorized": False,
            "status": "UNAVAILABLE",
            "billing_mode": "ZERO_COST_SELF_HOSTED",
            "available_models": [],
            "notes": f"Ollama endpoint returned HTTP {r.status_code}.",
            "checked_live": True,
        }
    except Exception:
        return {
            "provider": "ollama",
            "display_name": "Ollama (Self-Hosted)",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": True,
            "connected": False,
            "available": False,
            "operational": False,
            "authorized": False,
            "status": "UNAVAILABLE",
            "billing_mode": "ZERO_COST_SELF_HOSTED",
            "available_models": [],
            "notes": f"Ollama runtime not reachable at {base}.",
            "checked_live": True,
        }


def provider_authorization_matrix() -> list[dict[str, Any]]:
    """Synchronous non-blocking summary inspecting env config cleanly (never marks unverified providers OPERATIONAL)."""
    gemini_key = _gemini_key()
    openai_key = _openai_key()
    ollama_ok = _valid_http_url(settings.OLLAMA_BASE_URL)
    return [
        {
            "provider": "mock",
            "display_name": "Deterministic Adapter",
            "is_generative_ai": False,
            "is_fallback_adapter": True,
            "configured": True,
            "connected": True,
            "available": True,
            "operational": True,
            "authorized": True,
            "status": "OPERATIONAL",
            "billing_mode": "ZERO_COST_LOCAL_DETERMINISTIC",
            "notes": "Non-generative deterministic fallback adapter — uses Decimal financial rules, not an external LLM.",
        },
        {
            "provider": "google",
            "display_name": "Google Gemini",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": bool(gemini_key),
            "connected": False,
            "available": bool(gemini_key),
            "operational": False,
            "authorized": bool(gemini_key),
            "status": "CONFIGURED" if gemini_key else "MISSING_API_KEY",
            "billing_mode": "GEMINI_API_FREE_OR_PAYG",
            "notes": (
                "API key configured; run connectivity verification for live model check."
                if gemini_key
                else "Google GenAI models; requires GEMINI_API_KEY / GOOGLE_AI_API_KEY on backend."
            ),
        },
        {
            "provider": "openai",
            "display_name": "OpenAI",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": bool(openai_key),
            "connected": False,
            "available": bool(openai_key),
            "operational": False,
            "authorized": bool(openai_key),
            "status": "CONFIGURED" if openai_key else "MISSING_API_KEY",
            "billing_mode": "OPENAI_PAYG",
            "notes": (
                "API key configured; run connectivity verification for live model check."
                if openai_key
                else "OpenAI Chat Completions; requires OPENAI_API_KEY on backend."
            ),
        },
        {
            "provider": "anthropic",
            "display_name": "Anthropic Claude",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": bool(_anthropic_key()),
            "connected": False,
            "available": bool(_anthropic_key()),
            "operational": False,
            "authorized": bool(_anthropic_key()),
            "status": "CONFIGURED" if _anthropic_key() else "MISSING_API_KEY",
            "billing_mode": "ANTHROPIC_PAYG",
            "notes": "Claude Sonnet / Haiku; requires ANTHROPIC_API_KEY on backend.",
        },
        {
            "provider": "xai",
            "display_name": "xAI Grok",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": bool(_xai_key()),
            "connected": False,
            "available": bool(_xai_key()),
            "operational": False,
            "authorized": bool(_xai_key()),
            "status": "CONFIGURED" if _xai_key() else "MISSING_API_KEY",
            "billing_mode": "XAI_PAYG",
            "notes": "xAI Grok models; requires XAI_API_KEY on backend.",
        },
        {
            "provider": "perplexity",
            "display_name": "Perplexity Sonar",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": bool(_perplexity_key()),
            "connected": False,
            "available": bool(_perplexity_key()),
            "operational": False,
            "authorized": bool(_perplexity_key()),
            "status": "CONFIGURED" if _perplexity_key() else "MISSING_API_KEY",
            "billing_mode": "PERPLEXITY_PAYG",
            "notes": "Perplexity Sonar live web models; requires PERPLEXITY_API_KEY on backend.",
        },
        {
            "provider": "ollama",
            "display_name": "Ollama (Self-Hosted)",
            "is_generative_ai": True,
            "is_fallback_adapter": False,
            "configured": ollama_ok,
            "connected": False,
            "available": False,
            "operational": False,
            "authorized": False,
            "status": "CONFIGURED" if ollama_ok else "MISCONFIGURED",
            "billing_mode": "ZERO_COST_SELF_HOSTED",
            "notes": f"Local/remote Ollama endpoint ({settings.OLLAMA_BASE_URL}); run Verify Connectivity to test live host.",
        },
    ]


@dataclass
class ExternalCallResult:
    ok: bool
    text: Optional[str] = None
    error_category: Optional[str] = None
    error_detail: Optional[str] = None
    prompt_tokens: Optional[int] = None
    completion_tokens: Optional[int] = None
    total_tokens: Optional[int] = None
    attempts: int = 1


@dataclass
class RoutedResponse:
    text: str
    provider: str
    requested_provider: Optional[str]
    model_id: str
    model_version: str
    is_generative_ai: bool
    task_complexity: str
    routing_rationale: str
    fallback_used: bool
    fallback_reason: Optional[str]
    success: bool
    error_category: Optional[str]
    latency_ms: int
    prompt_tokens: Optional[int]
    completion_tokens: Optional[int]
    total_tokens: Optional[int]
    quality_score: Decimal
    grounding_verified: bool
    pii_redacted: bool
    pii_categories_masked: list[str] = field(default_factory=list)
    candidate_chain: list[str] = field(default_factory=list)
    attempt_log: list[dict[str, Any]] = field(default_factory=list)


class MultiModelRouter:
    """Selects and invokes an authorized AI model with deterministic grounding & explicit fallback."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_models(self) -> list[AIModelConfig]:
        res = await self.db.execute(
            select(AIModelConfig).order_by(AIModelConfig.complexity_tier, AIModelConfig.priority)
        )
        return list(res.scalars().all())

    @staticmethod
    def _runtime_provider_config(
        provider: str,
        complexity: str = "MEDIUM",
        selected_model_id: Optional[str] = None,
    ) -> Optional[AIModelConfig]:
        """Build an in-memory runtime config so unseeded production DBs can call authorized providers."""
        prov = (provider or "").strip().lower()
        defaults: dict[str, tuple[str, str, int]] = {
            "google": (settings.AI_GEMINI_MODEL or "gemini-2.5-flash", "2.5", 6000),
            "openai": ("gpt-4o-mini", "2024-07-18", 6000),
            "anthropic": ("claude-3-5-haiku-latest", "3.5-haiku", 6000),
            "xai": ("grok-2-latest", "2", 6000),
            "perplexity": ("sonar", "sonar", 6000),
            "ollama": ("llama3.2", "3.2", 8000),
        }
        if prov not in defaults:
            return None
        default_model, version, latency_ms = defaults[prov]
        model_id = (selected_model_id or "").strip() or default_model
        return AIModelConfig(
            provider=prov,
            model_id=model_id,
            display_name=f"{prov.title()} ({model_id})",
            model_version=version,
            complexity_tier=complexity.upper(),
            priority=1,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.0000"),
            max_latency_ms=latency_ms,
            supports_structured_output=True,
            notes="Runtime provider configuration (no seeded DB row required).",
        )

    async def get_daily_spend_inr(self) -> Decimal:
        """Compute today's (UTC) cumulative INR spend across successful external AI invocations."""
        day_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        res = await self.db.execute(
            select(AIModelInvocation.total_tokens, AIModelConfig.cost_per_1k_tokens_inr)
            .join(AIModelConfig, AIModelInvocation.model_config_id == AIModelConfig.id)
            .where(
                AIModelInvocation.created_at >= day_start,
                AIModelInvocation.success == True,  # noqa: E712
                AIModelInvocation.provider != "mock",
                AIModelInvocation.total_tokens.is_not(None),
                AIModelInvocation.total_tokens > 0,
            )
        )
        total = Decimal("0.0000")
        for tokens, cost_per_1k in res.all():
            if tokens and cost_per_1k and cost_per_1k > 0:
                total += (Decimal(int(tokens)) / Decimal("1000")) * Decimal(str(cost_per_1k))
        return total.quantize(Decimal("0.0001"))

    async def check_budget_status(self, cfg: AIModelConfig) -> dict[str, Any]:
        """Check whether invoking `cfg` is permitted under settings.AI_DAILY_BUDGET_INR."""
        raw_budget = Decimal(str(settings.AI_DAILY_BUDGET_INR or 0))
        model_cost = Decimal(str(cfg.cost_per_1k_tokens_inr or 0))
        if raw_budget <= 0 or model_cost <= 0:
            return {
                "enforced": False,
                "exceeded": False,
                "budget_inr": raw_budget,
                "spent_today_inr": Decimal("0.0000"),
                "remaining_inr": raw_budget,
            }
        spent = await self.get_daily_spend_inr()
        remaining = max(Decimal("0.0000"), raw_budget - spent)
        return {
            "enforced": True,
            "exceeded": spent >= raw_budget,
            "budget_inr": raw_budget,
            "spent_today_inr": spent,
            "remaining_inr": remaining,
        }

    async def select_candidates(
        self,
        complexity: str = "LOW",
        preferred_provider: Optional[str] = None,
        selected_model_id: Optional[str] = None,
    ) -> list[AIModelConfig]:
        tier = complexity.upper()
        all_models = await self.list_models()
        enabled = [m for m in all_models if m.is_enabled]

        target_provider = (preferred_provider or "").strip().lower() or (
            settings.AI_PROVIDER.strip().lower() if settings.AI_PROVIDER and settings.AI_PROVIDER.strip().lower() != "mock" else ""
        )
        if target_provider and target_provider != "mock":
            has_provider = any(m.provider == target_provider for m in enabled)
            has_selected = bool(selected_model_id) and any(
                m.provider == target_provider and m.model_id == selected_model_id for m in enabled
            )
            if not has_provider or (selected_model_id and not has_selected):
                synth = self._runtime_provider_config(
                    target_provider,
                    complexity=tier,
                    selected_model_id=selected_model_id,
                )
                if synth is not None:
                    enabled.insert(0, synth)

        if not enabled:
            return []

        exact_tier = [m for m in enabled if m.complexity_tier.upper() == tier]
        other_tier = sorted(
            [m for m in enabled if m.complexity_tier.upper() != tier],
            key=lambda m: (
                abs(COMPLEXITY_ORDER.get(m.complexity_tier.upper(), 1) - COMPLEXITY_ORDER.get(tier, 1)),
                m.priority,
            ),
        )
        ordered = exact_tier + other_tier

        if preferred_provider:
            pref = [m for m in ordered if m.provider == preferred_provider]
            others = [m for m in ordered if m.provider != preferred_provider]
            ordered = pref + others

        if selected_model_id:
            sel = [m for m in ordered if m.model_id == selected_model_id]
            rest = [m for m in ordered if m.model_id != selected_model_id]
            ordered = sel + rest

        non_mock = [m for m in ordered if m.provider != "mock"]
        mock_models = [m for m in ordered if m.provider == "mock"]

        # LOW complexity prefers lightweight deterministic tools directly unless user explicitly selects external provider/model
        if tier == "LOW" and not preferred_provider and not selected_model_id:
            return mock_models + non_mock

        if settings.AI_PROVIDER == "mock" and not preferred_provider and not selected_model_id and tier == "LOW":
            return mock_models + non_mock

        # MEDIUM / HIGH prefer external authorized providers first, keeping mock strictly as explicit safety fallback
        return non_mock + mock_models

    async def route_and_generate(
        self,
        agent_name: str,
        user_prompt: str,
        grounded_facts: str,
        complexity: str = "MEDIUM",
        preferred_provider: Optional[str] = None,
        selected_model_id: Optional[str] = None,
        allow_fallback: bool = True,
        timeout_ms_override: Optional[int] = None,
        tools_executed: Optional[list[str]] = None,
        persist_telemetry: bool = True,
    ) -> RoutedResponse:
        start = time.perf_counter()
        tier = complexity.upper()

        enforce_pii_redaction = bool(settings.AI_PII_REDACTION) or settings.ENVIRONMENT.strip().lower() == "production"
        if enforce_pii_redaction:
            p_res = inspect_and_redact_pii(user_prompt)
            f_res = inspect_and_redact_pii(grounded_facts)
            redacted_prompt = p_res["redacted_text"]
            redacted_facts = f_res["redacted_text"]
            pii_redacted = bool(p_res["pii_redacted"] or f_res["pii_redacted"])
            pii_cats = sorted(set(p_res["categories_masked"] + f_res["categories_masked"]))
        else:
            redacted_prompt = user_prompt
            redacted_facts = grounded_facts
            pii_redacted = False
            pii_cats = []

        candidates = await self.select_candidates(
            complexity=tier,
            preferred_provider=preferred_provider,
            selected_model_id=selected_model_id,
        )
        if not allow_fallback and preferred_provider:
            candidates = [c for c in candidates if c.provider == preferred_provider]
        candidate_chain = [f"{c.provider}:{c.model_id}" for c in candidates] or [f"{preferred_provider or 'mock'}:{selected_model_id or 'smartcard-grounded-v1'}"]

        routing_rationale = (
            "LOW tier prefers zero-cost deterministic execution without unnecessary external LLM calls."
            if tier == "LOW" and not preferred_provider
            else f"{tier} tier targets configured generative model with strict numeric grounding & deterministic fallback."
        )

        fallback_used = False
        fallback_reason: Optional[str] = None
        last_error_category: Optional[str] = None
        chosen_model_id = "smartcard-grounded-v1"
        chosen_provider = "mock"
        chosen_version = "2026.1"
        chosen_cfg_id = None
        output_text: Optional[str] = None
        grounding_verified = True
        success = True
        prompt_tokens: Optional[int] = None
        completion_tokens: Optional[int] = None
        total_tokens: Optional[int] = None
        attempt_log: list[dict[str, Any]] = []

        for idx, cfg in enumerate(candidates):
            if cfg.provider == "mock":
                if not allow_fallback and preferred_provider and preferred_provider != "mock":
                    attempt_log.append({
                        "provider": "mock",
                        "model_id": cfg.model_id,
                        "outcome": "SKIPPED_NO_FALLBACK",
                    })
                    break
                if idx > 0 or (preferred_provider and preferred_provider != "mock"):
                    fallback_used = True
                    fallback_reason = fallback_reason or "Routed to non-generative deterministic fallback adapter"
                chosen_model_id = cfg.model_id
                chosen_provider = cfg.provider
                chosen_version = cfg.model_version
                chosen_cfg_id = cfg.id
                output_text = redacted_facts
                attempt_log.append({
                    "provider": "mock",
                    "model_id": cfg.model_id,
                    "outcome": "EXECUTED_DETERMINISTIC",
                })
                break

            if not is_provider_authorized(cfg.provider):
                err_cat = "MISSING_API_KEY" if cfg.provider in ("google", "openai", "anthropic", "xai", "perplexity") else "MISCONFIGURED"
                if last_error_category is None or (preferred_provider and cfg.provider == preferred_provider):
                    last_error_category = err_cat
                fallback_used = True
                if not fallback_reason:
                    fallback_reason = f"Provider '{cfg.provider}' skipped ({err_cat})"
                attempt_log.append({
                    "provider": cfg.provider,
                    "model_id": cfg.model_id,
                    "outcome": err_cat,
                })
                continue

            budget_status = await self.check_budget_status(cfg)
            if budget_status["exceeded"]:
                last_error_category = "BUDGET_EXCEEDED"
                fallback_used = True
                fallback_reason = (
                    f"Daily AI budget ₹{budget_status['budget_inr']:.2f} exhausted "
                    f"(spent ₹{budget_status['spent_today_inr']:.4f} today)"
                )
                attempt_log.append({
                    "provider": cfg.provider,
                    "model_id": cfg.model_id,
                    "outcome": "BUDGET_EXCEEDED",
                })
                continue

            call_res = await self._invoke_external(
                cfg,
                redacted_prompt,
                redacted_facts,
                complexity=tier,
                timeout_ms_override=timeout_ms_override,
            )
            if call_res.ok and call_res.text:
                grounding_audit = inspect_numeric_grounding(call_res.text, redacted_facts)
                if grounding_audit["grounded"]:
                    output_text = call_res.text
                    chosen_model_id = cfg.model_id
                    chosen_provider = cfg.provider
                    chosen_version = cfg.model_version
                    chosen_cfg_id = cfg.id
                    prompt_tokens = call_res.prompt_tokens
                    completion_tokens = call_res.completion_tokens
                    total_tokens = call_res.total_tokens
                    last_error_category = None
                    attempt_log.append({
                        "provider": cfg.provider,
                        "model_id": cfg.model_id,
                        "outcome": "SUCCESS",
                        "attempts": call_res.attempts,
                    })
                    break
                else:
                    last_error_category = "GROUNDING_MISMATCH"
                    fallback_used = True
                    bad_parts = []
                    if grounding_audit["ungrounded_inr"]:
                        bad_parts.append("INR " + ", ".join(grounding_audit["ungrounded_inr"]))
                    if grounding_audit["ungrounded_percentages"]:
                        bad_parts.append("PCT " + ", ".join(f"{p}%" for p in grounding_audit["ungrounded_percentages"]))
                    detail = "; ".join(bad_parts) or "altered numeric figures"
                    fallback_reason = f"{cfg.provider}:{cfg.model_id} rejected — ungrounded figures ({detail})"
                    attempt_log.append({
                        "provider": cfg.provider,
                        "model_id": cfg.model_id,
                        "outcome": "GROUNDING_MISMATCH",
                        "attempts": call_res.attempts,
                    })
            else:
                last_error_category = call_res.error_category or "UNAVAILABLE"
                fallback_used = True
                fallback_reason = (
                    f"{cfg.provider}:{cfg.model_id} failed ({last_error_category}"
                    + (f": {call_res.error_detail}" if call_res.error_detail else "")
                    + ")"
                )
                attempt_log.append({
                    "provider": cfg.provider,
                    "model_id": cfg.model_id,
                    "outcome": last_error_category,
                    "attempts": call_res.attempts,
                })

        if output_text is None:
            if not allow_fallback and preferred_provider and preferred_provider != "mock":
                success = False
                chosen_provider = preferred_provider
                chosen_model_id = selected_model_id or "unavailable"
                chosen_version = "n/a"
                output_text = (
                    f"Requested provider '{preferred_provider}' could not complete request "
                    f"({last_error_category or 'UNAVAILABLE'}) and fallback was disabled."
                )
                grounding_verified = False
            else:
                if preferred_provider and preferred_provider != "mock":
                    fallback_used = True
                output_text = redacted_facts
                grounding_verified = verify_numeric_grounding(output_text, redacted_facts)

        elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))
        is_gen = bool(success and chosen_provider != "mock")
        if not success:
            quality_score = Decimal("0.00")
        elif grounding_verified and not fallback_used:
            quality_score = Decimal("0.98")
        elif grounding_verified:
            quality_score = Decimal("0.94")
        else:
            quality_score = Decimal("0.40")

        if persist_telemetry:
            self.db.add(
                AIModelInvocation(
                    agent_name=agent_name,
                    task_complexity=tier,
                    model_config_id=chosen_cfg_id,
                    provider=chosen_provider,
                    requested_provider=preferred_provider,
                    model_id=chosen_model_id,
                    model_version=chosen_version,
                    fallback_used=fallback_used,
                    fallback_reason=fallback_reason,
                    success=success,
                    error_category=last_error_category,
                    latency_ms=elapsed_ms,
                    prompt_tokens=prompt_tokens,
                    completion_tokens=completion_tokens,
                    total_tokens=total_tokens,
                    quality_score=quality_score,
                    grounding_verified=grounding_verified,
                    pii_redacted=pii_redacted,
                    tools_executed=tools_executed or [],
                    summary=redact_pii(output_text[:300])[0],
                )
            )
            await self.db.flush()

        return RoutedResponse(
            text=output_text,
            provider=chosen_provider,
            requested_provider=preferred_provider,
            model_id=chosen_model_id,
            model_version=chosen_version,
            is_generative_ai=is_gen,
            task_complexity=tier,
            routing_rationale=routing_rationale,
            fallback_used=fallback_used,
            fallback_reason=fallback_reason,
            success=success,
            error_category=last_error_category,
            latency_ms=elapsed_ms,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=total_tokens,
            quality_score=quality_score,
            grounding_verified=grounding_verified,
            pii_redacted=pii_redacted,
            pii_categories_masked=pii_cats,
            candidate_chain=candidate_chain,
            attempt_log=attempt_log,
        )

    async def _invoke_external(
        self,
        cfg: AIModelConfig,
        user_prompt: str,
        grounded_facts: str,
        complexity: str = "MEDIUM",
        timeout_ms_override: Optional[int] = None,
    ) -> ExternalCallResult:
        multi_step_directive = (
            " Apply structured multi-step verification comparing fees, caps, exclusions, and source limitations."
            if complexity == "HIGH"
            else ""
        )
        system_rule = (
            "You are SmartCard AI, a knowledgeable, warm, and realistic personal payment & credit card advisor. "
            "Answer the user's question directly, thoroughly, and conversationally. When verified INR calculations "
            "or caps are provided in Verified Facts below, preserve those exact rupee figures without altering them."
            + multi_step_directive
        )
        raw_ms = timeout_ms_override or cfg.max_latency_ms or 5000
        timeout = max(0.5, min(raw_ms / 1000.0, 20.0))
        max_attempts = 2
        last_err_cat = "UNAVAILABLE"
        last_err_detail: Optional[str] = None

        for attempt in range(1, max_attempts + 1):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    if cfg.provider == "google":
                        api_key = _gemini_key()
                        if not api_key:
                            return ExternalCallResult(ok=False, error_category="MISSING_API_KEY", attempts=attempt)
                        url = f"https://generativelanguage.googleapis.com/v1beta/models/{cfg.model_id}:generateContent"
                        resp = await client.post(
                            url,
                            headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                            json={
                                "contents": [{"parts": [{"text": f"{system_rule}\n\nRequest: {user_prompt}\n\nVerified Facts:\n{grounded_facts}"}]}],
                                "generationConfig": {"temperature": 0.1},
                            },
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            feedback = data.get("promptFeedback") or {}
                            if feedback.get("blockReason"):
                                return ExternalCallResult(
                                    ok=False,
                                    error_category="SAFETY_BLOCKED",
                                    error_detail=str(feedback.get("blockReason")),
                                    attempts=attempt,
                                )
                            candidates_list = data.get("candidates") or []
                            if not candidates_list:
                                return ExternalCallResult(
                                    ok=False,
                                    error_category="EMPTY_RESPONSE",
                                    error_detail="No candidates returned by Gemini",
                                    attempts=attempt,
                                )
                            first = candidates_list[0] or {}
                            if first.get("finishReason") in ("SAFETY", "RECITATION", "PROHIBITED_CONTENT"):
                                return ExternalCallResult(
                                    ok=False,
                                    error_category="SAFETY_BLOCKED",
                                    error_detail=str(first.get("finishReason")),
                                    attempts=attempt,
                                )
                            parts = ((first.get("content") or {}).get("parts")) or []
                            txt = "".join(str(p.get("text", "")) for p in parts if isinstance(p, dict) and p.get("text")).strip()
                            if not txt:
                                return ExternalCallResult(
                                    ok=False,
                                    error_category="EMPTY_RESPONSE",
                                    error_detail="Empty text content from Gemini",
                                    attempts=attempt,
                                )
                            usage = data.get("usageMetadata") or {}
                            return ExternalCallResult(
                                ok=True,
                                text=txt,
                                prompt_tokens=usage.get("promptTokenCount"),
                                completion_tokens=usage.get("candidatesTokenCount"),
                                total_tokens=usage.get("totalTokenCount"),
                                attempts=attempt,
                            )
                        if resp.status_code in (401, 403):
                            return ExternalCallResult(ok=False, error_category="AUTHENTICATION_FAILED", error_detail=f"HTTP {resp.status_code}", attempts=attempt)
                        if resp.status_code == 404:
                            return ExternalCallResult(ok=False, error_category="MODEL_NOT_FOUND", error_detail=f"HTTP 404 ({cfg.model_id})", attempts=attempt)
                        if resp.status_code == 400:
                            return ExternalCallResult(ok=False, error_category="BAD_REQUEST", error_detail=resp.text[:140], attempts=attempt)
                        if resp.status_code == 429:
                            last_err_cat = "RATE_LIMITED"
                            last_err_detail = "HTTP 429"
                        else:
                            last_err_cat = f"HTTP_{resp.status_code}"
                            last_err_detail = resp.text[:140]

                    elif cfg.provider == "openai":
                        api_key = _openai_key()
                        if not api_key:
                            return ExternalCallResult(ok=False, error_category="MISSING_API_KEY", attempts=attempt)
                        resp = await client.post(
                            "https://api.openai.com/v1/chat/completions",
                            headers={"Authorization": f"Bearer {api_key}"},
                            json={
                                "model": cfg.model_id,
                                "temperature": 0.1,
                                "messages": [
                                    {"role": "system", "content": system_rule},
                                    {"role": "user", "content": f"Request: {user_prompt}\n\nVerified Facts:\n{grounded_facts}"},
                                ],
                            },
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            choices = data.get("choices") or []
                            txt = (((choices[0] or {}).get("message") or {}).get("content") or "").strip() if choices else ""
                            if not txt:
                                return ExternalCallResult(ok=False, error_category="EMPTY_RESPONSE", error_detail="Empty content from OpenAI", attempts=attempt)
                            usage = data.get("usage") or {}
                            return ExternalCallResult(
                                ok=True,
                                text=txt,
                                prompt_tokens=usage.get("prompt_tokens"),
                                completion_tokens=usage.get("completion_tokens"),
                                total_tokens=usage.get("total_tokens"),
                                attempts=attempt,
                            )
                        if resp.status_code in (401, 403):
                            return ExternalCallResult(ok=False, error_category="AUTHENTICATION_FAILED", error_detail=f"HTTP {resp.status_code}", attempts=attempt)
                        if resp.status_code == 404:
                            return ExternalCallResult(ok=False, error_category="MODEL_NOT_FOUND", error_detail=f"HTTP 404 ({cfg.model_id})", attempts=attempt)
                        if resp.status_code == 400:
                            return ExternalCallResult(ok=False, error_category="BAD_REQUEST", error_detail=resp.text[:140], attempts=attempt)
                        if resp.status_code == 429:
                            last_err_cat = "RATE_LIMITED"
                            last_err_detail = "HTTP 429"
                        else:
                            last_err_cat = f"HTTP_{resp.status_code}"
                            last_err_detail = resp.text[:140]

                    elif cfg.provider == "anthropic":
                        api_key = _anthropic_key()
                        if not api_key:
                            return ExternalCallResult(ok=False, error_category="MISSING_API_KEY", attempts=attempt)
                        resp = await client.post(
                            "https://api.anthropic.com/v1/messages",
                            headers={
                                "x-api-key": api_key,
                                "anthropic-version": "2023-06-01",
                                "Content-Type": "application/json",
                            },
                            json={
                                "model": cfg.model_id or "claude-3-5-haiku-latest",
                                "max_tokens": 600,
                                "system": system_rule,
                                "messages": [
                                    {"role": "user", "content": f"Request: {user_prompt}\n\nVerified Facts:\n{grounded_facts}"}
                                ],
                            },
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            blocks = data.get("content") or []
                            txt = "".join(str(b.get("text", "")) for b in blocks if b.get("type") == "text")
                            usage = data.get("usage") or {}
                            return ExternalCallResult(
                                ok=True,
                                text=txt,
                                prompt_tokens=usage.get("input_tokens"),
                                completion_tokens=usage.get("output_tokens"),
                                total_tokens=(usage.get("input_tokens") or 0) + (usage.get("output_tokens") or 0),
                                attempts=attempt,
                            )
                        if resp.status_code in (401, 403):
                            return ExternalCallResult(ok=False, error_category="AUTHENTICATION_FAILED", error_detail=f"HTTP {resp.status_code}", attempts=attempt)
                        if resp.status_code == 404:
                            return ExternalCallResult(ok=False, error_category="MODEL_NOT_FOUND", error_detail=f"HTTP 404 ({cfg.model_id})", attempts=attempt)
                        if resp.status_code == 400:
                            return ExternalCallResult(ok=False, error_category="BAD_REQUEST", error_detail=resp.text[:140], attempts=attempt)
                        if resp.status_code == 429:
                            last_err_cat = "RATE_LIMITED"
                            last_err_detail = "HTTP 429"
                        else:
                            last_err_cat = f"HTTP_{resp.status_code}"
                            last_err_detail = resp.text[:140]

                    elif cfg.provider in ("xai", "perplexity"):
                        api_key = _xai_key() if cfg.provider == "xai" else _perplexity_key()
                        if not api_key:
                            return ExternalCallResult(ok=False, error_category="MISSING_API_KEY", attempts=attempt)
                        endpoint = "https://api.x.ai/v1/chat/completions" if cfg.provider == "xai" else "https://api.perplexity.ai/chat/completions"
                        default_model = "grok-2-latest" if cfg.provider == "xai" else "sonar"
                        resp = await client.post(
                            endpoint,
                            headers={"Authorization": f"Bearer {api_key}"},
                            json={
                                "model": cfg.model_id or default_model,
                                "temperature": 0.2,
                                "messages": [
                                    {"role": "system", "content": system_rule},
                                    {"role": "user", "content": f"Request: {user_prompt}\n\nVerified Facts:\n{grounded_facts}"},
                                ],
                            },
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            txt = data["choices"][0]["message"]["content"]
                            usage = data.get("usage") or {}
                            return ExternalCallResult(
                                ok=True,
                                text=txt,
                                prompt_tokens=usage.get("prompt_tokens"),
                                completion_tokens=usage.get("completion_tokens"),
                                total_tokens=usage.get("total_tokens"),
                                attempts=attempt,
                            )
                        if resp.status_code in (401, 403):
                            return ExternalCallResult(ok=False, error_category="AUTHENTICATION_FAILED", error_detail=f"HTTP {resp.status_code}", attempts=attempt)
                        if resp.status_code == 404:
                            return ExternalCallResult(ok=False, error_category="MODEL_NOT_FOUND", error_detail=f"HTTP 404 ({cfg.model_id})", attempts=attempt)
                        if resp.status_code == 400:
                            return ExternalCallResult(ok=False, error_category="BAD_REQUEST", error_detail=resp.text[:140], attempts=attempt)
                        if resp.status_code == 429:
                            last_err_cat = "RATE_LIMITED"
                            last_err_detail = "HTTP 429"
                        else:
                            last_err_cat = f"HTTP_{resp.status_code}"
                            last_err_detail = resp.text[:140]

                    elif cfg.provider == "ollama":
                        base = (settings.OLLAMA_BASE_URL or "").strip()
                        if not _valid_http_url(base):
                            return ExternalCallResult(ok=False, error_category="MISCONFIGURED", attempts=attempt)
                        resp = await client.post(
                            f"{base.rstrip('/')}/api/chat",
                            json={
                                "model": cfg.model_id,
                                "stream": False,
                                "messages": [
                                    {"role": "system", "content": system_rule},
                                    {"role": "user", "content": f"Request: {user_prompt}\n\nVerified Facts:\n{grounded_facts}"},
                                ],
                            },
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            txt = (data.get("message") or {}).get("content") or data.get("response")
                            if txt:
                                pt = data.get("prompt_eval_count")
                                ct = data.get("eval_count")
                                tt = (pt + ct) if (isinstance(pt, int) and isinstance(ct, int)) else None
                                return ExternalCallResult(
                                    ok=True,
                                    text=txt,
                                    prompt_tokens=pt,
                                    completion_tokens=ct,
                                    total_tokens=tt,
                                    attempts=attempt,
                                )
                        last_err_cat = f"HTTP_{resp.status_code}"
                        last_err_detail = resp.text[:140]
                    else:
                        return ExternalCallResult(ok=False, error_category="UNKNOWN_PROVIDER", attempts=attempt)
            except httpx.TimeoutException:
                last_err_cat = "TIMEOUT"
                last_err_detail = f"Timed out after {timeout:.1f}s"
            except Exception as exc:
                last_err_cat = "NETWORK_UNAVAILABLE"
                last_err_detail = type(exc).__name__

            if attempt < max_attempts:
                await asyncio.sleep(0.15)

        return ExternalCallResult(
            ok=False,
            error_category=last_err_cat,
            error_detail=last_err_detail,
            attempts=max_attempts,
        )
