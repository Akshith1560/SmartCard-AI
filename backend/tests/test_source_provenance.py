"""Regression cases for financial source provenance classification."""
import pytest

from app.services.intelligence.source_provenance import classify_source_url


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("https://www.hdfcbank.com/terms.pdf", "TIER_2_OFFICIAL_TC"),
        ("https://www.sbicard.com/en/mitc.page", "TIER_2_OFFICIAL_TC"),
        ("https://www.hdfcbank.com/marketing.pdf", "TIER_1_OFFICIAL_BANK"),
        ("https://www.hdfcbank.com/?next=terms.pdf", "TIER_1_OFFICIAL_BANK"),
        ("https://www.online.citibank.co.in/", "TIER_1_OFFICIAL_BANK"),
        ("https://www.hsbc.co.in/", "TIER_1_OFFICIAL_BANK"),
        ("https://www.npci.org.in/", "TIER_1_OFFICIAL_BANK"),
        ("https://www.amazon.in/terms.pdf", "TIER_4_AUTHORIZED_PROVIDER"),
        ("https://www.HDFCBANK.COM:443/", "TIER_1_OFFICIAL_BANK"),
        ("https://www.hdfcbank.com./", "TIER_1_OFFICIAL_BANK"),
        ("https://example.invalid/terms.pdf", "TIER_5_SECONDARY"),
        ("https://example.invalid/hdfcbank", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com.example.invalid/terms.pdf", "TIER_5_SECONDARY"),
        ("https://not-hdfcbank.com/", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com@example.invalid/", "TIER_5_SECONDARY"),
        ("https://example.invalid@hdfcbank.com/", "TIER_5_SECONDARY"),
        ("https://example.invalid/?ref=amazon.in", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com:444/terms.pdf", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com:bad/", "TIER_5_SECONDARY"),
        ("http://hdfcbank.com/terms.pdf", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com\\@example.invalid/", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com/\nterms.pdf", "TIER_5_SECONDARY"),
        ("https://[bad", "TIER_5_SECONDARY"),
        ("//hdfcbank.com/terms.pdf", "TIER_5_SECONDARY"),
        (None, "TIER_5_SECONDARY"),
        ("", "TIER_5_SECONDARY"),
    ],
)
def test_source_url_classification(url, expected):
    assert classify_source_url(url) == expected
