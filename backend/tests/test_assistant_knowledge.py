import pytest
import httpx
from collections import OrderedDict
from app.services.ai.assistant import contextual_purchase
from app.services.ai import knowledge


def test_intent_and_followup():
    assert contextual_purchase("What happened in 2026?", []) is None
    assert contextual_purchase("Explain iPhone 17", []) is None
    assert contextual_purchase("What is EMI?", []) is None
    assert contextual_purchase("Best card for 2026 on Amazon?", []) is None
    assert contextual_purchase("12k on Amazon", []).amount == 12000
    p = contextual_purchase("Which card for iPhone 17 at ₹45000 on Amazon?", [])
    assert p.amount == 45000
    follow = contextual_purchase("What about Flipkart?", [
        {"role": "user", "content": "Which card should I use for ₹25000 on Amazon?"}])
    assert follow.amount == 25000 and follow.merchant_name == "Flipkart"
    assert contextual_purchase("What about Flipkart?", [{"role": "assistant", "content": "₹25000 on Amazon"}]) is None


def test_public_privacy():
    assert knowledge.public_topic("Explain photosynthesis") == "Explain photosynthesis"
    assert knowledge.public_topic("my account number 123456789012") is None
    assert knowledge.public_topic("What is the latest bank interest rate?") is None
    assert knowledge.public_topic("https://example.com") is None
    assert knowledge.public_topic("Explain this email a@example.com") is None


@pytest.mark.asyncio
async def test_general_financial_guidance_not_fake_purchases(client):
    r = await client.post("/api/v1/assistant/chat", json={"message": "What happened in 2026?"})
    assert r.status_code == 200 and r.json()["recommendations"] is None
    assert r.json()["knowledge"]["mode"] == "local"
    r = await client.post("/api/v1/assistant/chat", json={"message": "What is cashback?"})
    assert r.status_code == 200 and r.json()["intent"] == "financial_guidance"
    assert r.json()["recommendations"] is None and "Cashback" in r.json()["reply"]
    assert r.json()["knowledge"]["sources"]


@pytest.mark.asyncio
async def test_no_external_call_without_consent(client, monkeypatch):
    async def fail(_):
        raise AssertionError("No public lookup without consent")
    monkeypatch.setattr("app.services.ai.assistant.public_lookup", fail)
    r = await client.post("/api/v1/assistant/chat", json={"message": "Explain cloud computing"})
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_public_sources_and_generation_disabled(client, monkeypatch):
    async def lookup(text):
        assert text == "Explain cloud computing"
        return "A public educational reference.", [{
            "title": "Cloud computing", "url": "https://en.wikipedia.org/?curid=1",
            "kind": "public_reference", "retrieved_at": "2026-12-08T00:00:00+00:00"
        }]
    monkeypatch.setattr("app.services.ai.assistant.public_lookup", lookup)
    monkeypatch.setattr("app.core.config.settings.ASSISTANT_ENABLE_GENERATIVE", False)
    r = await client.post("/api/v1/assistant/chat", json={
        "message": "Explain cloud computing", "allow_public_lookup": True, "use_connected_ai": True})
    assert r.status_code == 200 and r.json()["knowledge"]["mode"] == "public_reference"
    assert r.json()["knowledge"]["sources"][0]["kind"] == "public_reference"
    assert r.json()["recommendations"] is None


@pytest.mark.asyncio
async def test_history_bounded(client):
    r = await client.post("/api/v1/assistant/chat", json={
        "message": "Hello", "conversation_history": [{"role": "user", "content": "hello"}] * 9})
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_public_api_cache_and_attribution(monkeypatch):
    calls = []
    class FakeClient:
        def __init__(self, **kwargs):
            assert kwargs["follow_redirects"] is False
        async def __aenter__(self):
            return self
        async def __aexit__(self, *args):
            pass
        async def get(self, url, **kwargs):
            calls.append((url, kwargs))
            return httpx.Response(200, json={"query": {"pages": [{
                "pageid": 42, "title": "Photosynthesis", "extract": "Plants use light energy.",
                "index": 1
            }]}})
    monkeypatch.setattr(knowledge, "_CACHE", OrderedDict())
    monkeypatch.setattr(knowledge, "_next_request", 0.0)
    monkeypatch.setattr(knowledge.httpx, "AsyncClient", FakeClient)
    answer, sources = await knowledge.public_lookup("Explain photosynthesis")
    repeated, second = await knowledge.public_lookup("Explain photosynthesis")
    assert len(calls) == 1
    assert calls[0][0] == "https://en.wikipedia.org/w/api.php"
    assert calls[0][1]["params"]["gsrsearch"] == "Explain photosynthesis"
    assert answer == repeated and sources == second
    assert "CC BY-SA" in answer
    assert sources[0]["url"] == "https://en.wikipedia.org/?curid=42"
    assert sources[0]["retrieved_at"]
    await knowledge.public_lookup("my password is private")
    assert len(calls) == 1
