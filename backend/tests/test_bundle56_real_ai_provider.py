import httpx
import pytest
from unittest.mock import AsyncMock

from app.core.config import settings
from app.db.base import AsyncSessionLocal, create_all_tables
from app.services.ai.assistant import SmartPaymentAssistant
from app.services.ai.router import MultiModelRouter


class _FakeAsyncClient:
    def __init__(self, handler, *args, **kwargs):
        self._handler = handler

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, url, **kwargs):
        return self._handler(url, kwargs)


@pytest.mark.asyncio
async def test_bundle56_unseeded_production_db_invokes_live_gemini_and_redacts_pii(monkeypatch):
    captured = {}

    def fake_post(url, kwargs):
        captured["url"] = url
        captured["headers"] = kwargs.get("headers")
        captured["json"] = kwargs.get("json")
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [{"text": "Based on verified facts, net benefit is ₹500.00."}]
                        },
                        "finishReason": "STOP",
                    }
                ],
                "usageMetadata": {
                    "promptTokenCount": 42,
                    "candidatesTokenCount": 14,
                    "totalTokenCount": 56,
                },
            },
        )

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(settings, "AI_PROVIDER", "google")
    monkeypatch.setattr(settings, "AI_GEMINI_MODEL", "gemini-2.5-flash")
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _FakeAsyncClient(fake_post, *a, **kw))

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        router = MultiModelRouter(db)
        monkeypatch.setattr(router, "list_models", AsyncMock(return_value=[]))
        res = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="My card is 4532 1234 5678 9010, email test@example.com — explain my ₹500.00 benefit",
            grounded_facts="Verified net benefit is ₹500.00.",
            complexity="MEDIUM",
            preferred_provider="google",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res.success is True
    assert res.is_generative_ai is True
    assert res.provider == "google"
    assert res.model_id == "gemini-2.5-flash"
    assert res.total_tokens == 56
    assert res.pii_redacted is True
    assert "generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent" in captured["url"]
    outbound_text = captured["json"]["contents"][0]["parts"][0]["text"]
    assert "4532 1234 5678 9010" not in outbound_text
    assert "test@example.com" not in outbound_text


@pytest.mark.asyncio
async def test_bundle56_never_silently_substitutes_mock_when_fallback_disabled(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", None)
    monkeypatch.setattr(settings, "GOOGLE_AI_API_KEY", None)
    monkeypatch.setattr(settings, "ANTHROPIC_API_KEY", None)

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        router = MultiModelRouter(db)
        res_google = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="Explain credit card APR",
            grounded_facts="Verified APR explanation.",
            complexity="MEDIUM",
            preferred_provider="google",
            allow_fallback=False,
            persist_telemetry=False,
        )
        res_anth = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="Explain credit card APR",
            grounded_facts="Verified APR explanation.",
            complexity="MEDIUM",
            preferred_provider="anthropic",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res_google.success is False
    assert res_google.is_generative_ai is False
    assert res_google.error_category == "MISSING_API_KEY"
    assert res_anth.success is False
    assert res_anth.is_generative_ai is False
    assert res_anth.error_category == "MISSING_API_KEY"


@pytest.mark.asyncio
async def test_bundle56_gemini_safety_block_and_404_fail_fast(monkeypatch):
    call_count = {"n": 0}

    def safety_post(url, kwargs):
        call_count["n"] += 1
        return httpx.Response(200, json={"promptFeedback": {"blockReason": "SAFETY"}, "candidates": []})

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _FakeAsyncClient(safety_post, *a, **kw))

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        router = MultiModelRouter(db)
        res_safety = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="Test prompt",
            grounded_facts="Verified facts.",
            complexity="MEDIUM",
            preferred_provider="google",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res_safety.success is False
    assert res_safety.error_category == "SAFETY_BLOCKED"
    assert call_count["n"] == 1

    call_count["n"] = 0

    def not_found_post(url, kwargs):
        call_count["n"] += 1
        return httpx.Response(404, text="model not found")

    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _FakeAsyncClient(not_found_post, *a, **kw))

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        router = MultiModelRouter(db)
        res_404 = await router.route_and_generate(
            agent_name="test_agent",
            user_prompt="Test prompt",
            grounded_facts="Verified facts.",
            complexity="MEDIUM",
            preferred_provider="google",
            selected_model_id="nonexistent-model",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res_404.success is False
    assert res_404.error_category == "MODEL_NOT_FOUND"
    assert call_count["n"] == 1


@pytest.mark.asyncio
async def test_bundle56_assistant_reports_transparent_ai_provenance_on_rate_limit(monkeypatch):
    def rate_limit_post(url, kwargs):
        return httpx.Response(429, text="quota exceeded")

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(settings, "AI_PROVIDER", "google")
    monkeypatch.setattr(settings, "ASSISTANT_ENABLE_GENERATIVE", True)
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _FakeAsyncClient(rate_limit_post, *a, **kw))

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        assistant = SmartPaymentAssistant(db)
        reply, intent, recs, meta = await assistant.respond(
            message="Explain photosynthesis briefly",
            user_payment_methods=[],
            allow_public_lookup=False,
            use_connected_ai=True,
        )

    assert meta["mode"] != "model_explanation"
    assert meta["is_generative_ai"] is False
    assert meta["ai_error_category"] == "RATE_LIMITED"
    assert recs == []
