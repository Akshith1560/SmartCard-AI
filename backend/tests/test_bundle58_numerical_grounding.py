import httpx
import pytest
from unittest.mock import AsyncMock

from app.core.config import settings
from app.db.base import AsyncSessionLocal, create_all_tables
from app.services.ai.router import (
    MultiModelRouter,
    extract_inr_figures,
    extract_percentage_figures,
    inspect_numeric_grounding,
    verify_numeric_grounding,
)


def test_bundle58_extracts_shorthand_indian_currency_and_trailing_inr():
    text = "Spend ₹25k or Rs 1.5 lakh (also written 5000 INR or 250 rupees) capped at ₹2 cr."
    extracted = extract_inr_figures(text)
    assert "25000.00" in extracted
    assert "150000.00" in extracted
    assert "5000.00" in extracted
    assert "250.00" in extracted
    assert "20000000.00" in extracted


def test_bundle58_rejects_hallucinated_inr_even_when_grounded_facts_have_zero_figures():
    facts = "No verified cashback offer is available for this card at this merchant."
    hallucinated = "You can still expect ₹2,500 cashback or ₹5k bonus points!"
    audit = inspect_numeric_grounding(hallucinated, facts)
    assert audit["grounded"] is False
    assert "2500.00" in audit["ungrounded_inr"]
    assert "5000.00" in audit["ungrounded_inr"]
    assert verify_numeric_grounding(hallucinated, facts) is False


def test_bundle58_rejects_hallucinated_percentages_in_financial_narration():
    facts = "Top card gives 5% cashback (₹500.00 net benefit) with 18% GST on processing fee."
    valid = "You earn 5.0% cashback worth ₹500.00 with 18% GST applied."
    forged = "You earn 15% cashback worth ₹500.00 with 0% GST!"
    assert verify_numeric_grounding(valid, facts) is True
    audit = inspect_numeric_grounding(forged, facts)
    assert audit["grounded"] is False
    assert "15.00" in audit["ungrounded_percentages"]
    assert "0.00" in audit["ungrounded_percentages"]


def test_bundle58_extract_percentage_normalizes_decimals():
    assert extract_percentage_figures("5%, 5.0%, 15.25% p.a.") == {"5.00", "15.25"}


def test_bundle58_allows_non_financial_educational_reply_without_inr():
    facts = "General educational question about photosynthesis."
    reply = "Photosynthesis converts sunlight into chemical energy with roughly 3% to 6% efficiency."
    assert verify_numeric_grounding(reply, facts) is True


@pytest.mark.asyncio
async def test_bundle58_router_rejects_hallucinated_llm_percentage_and_reports_exact_figure(monkeypatch):
    class _HallucinatingClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, **kwargs):
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [{"text": "Amazing deal: 25% cashback and ₹9,999 bonus on your ₹500.00 benefit!"}]
                            },
                            "finishReason": "STOP",
                        }
                    ]
                },
            )

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _HallucinatingClient())

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        router = MultiModelRouter(db)
        monkeypatch.setattr(router, "list_models", AsyncMock(return_value=[]))
        res = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="Summarize my benefit",
            grounded_facts="Verified net benefit is ₹500.00 (5% cashback).",
            complexity="MEDIUM",
            preferred_provider="google",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res.success is False
    assert res.is_generative_ai is False
    assert res.error_category == "GROUNDING_MISMATCH"
    assert "9999.00" in (res.fallback_reason or "")
    assert "25.00%" in (res.fallback_reason or "")
