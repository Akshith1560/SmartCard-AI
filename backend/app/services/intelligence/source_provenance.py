"""Conservative URL-origin classification; does not verify financial claims."""
from __future__ import annotations

import re
from urllib.parse import urlsplit

SECONDARY = "TIER_5_SECONDARY"
OFFICIAL = "TIER_1_OFFICIAL_BANK"
TERMS = "TIER_2_OFFICIAL_TC"
MERCHANT = "TIER_4_AUTHORIZED_PROVIDER"

# Exact domains from the existing issuer/catalog configuration, plus the
# regulatory sources already supported by the provenance pipeline.
ISSUER_DOMAINS = frozenset({
    "hdfcbank.com", "sbicard.com", "icicibank.com", "axisbank.com",
    "kotak.com", "yesbank.in", "indusind.com", "rblbank.com",
    "idfcfirstbank.com", "federalbank.co.in", "aubank.in", "sc.com",
    "citibank.co.in", "americanexpress.com", "hsbc.co.in",
    "npci.org.in", "rbi.org.in",
})
MERCHANT_DOMAINS = frozenset({
    "amazon.in", "flipkart.com", "swiggy.com", "zomato.com", "croma.com",
})
_TERMS_PATH = re.compile(r"(?:^|[/_.-])(?:terms|mitc)(?:$|[/_.-])", re.I)


def _matches_domain(host: str, domains: frozenset[str]) -> bool:
    return any(host == domain or host.endswith("." + domain) for domain in domains)


def classify_source_url(source_url: str | None) -> str:
    """Classify a supplied URL, not its contents, authenticity or freshness."""
    if not source_url or not isinstance(source_url, str):
        return SECONDARY
    if any(ch.isspace() or ord(ch) < 32 or ord(ch) == 127 for ch in source_url):
        return SECONDARY
    if "\\" in source_url:
        return SECONDARY
    try:
        parts = urlsplit(source_url)
        if (
            parts.scheme != "https"
            or not parts.hostname
            or parts.username is not None
            or parts.password is not None
            or parts.port not in (None, 443)
        ):
            return SECONDARY
        host = parts.hostname.lower().removesuffix(".")
    except (ValueError, UnicodeError):
        return SECONDARY
    if _matches_domain(host, ISSUER_DOMAINS):
        # A PDF filename or query parameter alone does not establish that
        # the document contains official terms.
        return TERMS if _TERMS_PATH.search(parts.path) else OFFICIAL
    if _matches_domain(host, MERCHANT_DOMAINS):
        # Existing tier identifier is retained for API compatibility; this
        # identifies a known merchant origin, not a contractual data feed.
        return MERCHANT
    return SECONDARY
