import httpx
import pytest
from unittest.mock import AsyncMock

from app.core.config import Settings, settings
from app.db.base import AsyncSessionLocal, create_all_tables
from app.services.ai.router import MultiModelRouter, inspect_and_redact_pii


def test_bundle57_redacts_all_nine_categories_plus_gov_id_and_auth_secrets():
    sample = (
        "My name is Rohan Sharma, email rohan@example.com, phone +91-9876543210, "
        "UPI rohan@ptyes, card 4532 1234 5678 9010, CVV 482, ATM PIN 9042, OTP 654321, "
        "account no 987654321012, IFSC hdfc0001234, PAN ABCDE1234F, Aadhaar 2345 6789 0123, "
        "UTR 20261213ABCD9988, address Flat 4B Road 12 Banjara Hills for ₹18,500 at Amazon."
    )
    res = inspect_and_redact_pii(sample)
    redacted = res["redacted_text"]
    cats = set(res["categories_masked"])

    assert res["pii_redacted"] is True
    for expected in (
        "PERSON_NAME",
        "EMAIL",
        "PHONE",
        "UPI_HANDLE",
        "CARD_DIGITS",
        "BANK_ACCOUNT",
        "IFSC",
        "TRANSACTION_REF",
        "ADDRESS",
        "GOV_ID",
        "AUTH_SECRET",
    ):
        assert expected in cats, f"Missing category {expected}; got {cats}"

    for leak in (
        "Rohan Sharma",
        "rohan@example.com",
        "9876543210",
        "rohan@ptyes",
        "4532 1234 5678 9010",
        "482",
        "9042",
        "654321",
        "987654321012",
        "hdfc0001234",
        "ABCDE1234F",
        "2345 6789 0123",
        "20261213ABCD9988",
        "Banjara Hills",
    ):
        assert leak not in redacted, f"Sensitive value leaked: {leak} in {redacted}"

    # Non-sensitive financial context must remain intact
    assert "₹18,500" in redacted
    assert "Amazon" in redacted


def test_bundle57_preserves_legitimate_financial_queries_without_false_positives():
    clean_query = "Compare HDFC Infinia vs SBI Cashback for ₹25,000.50 electronics spend on 6 months EMI at Flipkart."
    res = inspect_and_redact_pii(clean_query)
    assert res["pii_redacted"] is False
    assert res["categories_masked"] == []
    assert res["redacted_text"] == clean_query


def test_bundle57_production_safety_blocks_disabled_pii_redaction():
    prod_settings = Settings(
        ENVIRONMENT="production",
        DEBUG=False,
        SECRET_KEY="a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8",
        DATABASE_URL="postgresql+asyncpg://user:pass@db.example.com/smartcard",
        AI_PII_REDACTION=False,
    )
    with pytest.raises(RuntimeError, match="AI_PII_REDACTION"):
        prod_settings.validate_production_safety()


@pytest.mark.asyncio
async def test_bundle57_production_router_enforces_pii_redaction_even_if_flag_false(monkeypatch):
    captured = {}

    class _FakeClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, **kwargs):
            captured["text"] = kwargs["json"]["contents"][0]["parts"][0]["text"]
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {"content": {"parts": [{"text": "Verified net benefit is ₹500.00."}]}, "finishReason": "STOP"}
                    ]
                },
            )

    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "AI_PII_REDACTION", False)
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _FakeClient())

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        router = MultiModelRouter(db)
        monkeypatch.setattr(router, "list_models", AsyncMock(return_value=[]))
        res = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="My PAN ABCDE1234F and CVV 991 for ₹500.00",
            grounded_facts="Verified net benefit is ₹500.00.",
            complexity="MEDIUM",
            preferred_provider="google",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res.success is True
    assert res.pii_redacted is True
    assert "ABCDE1234F" not in captured["text"]
    assert "991" not in captured["text"]
