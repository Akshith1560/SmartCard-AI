"""Synthetic provider fixtures only. Never used as live product data."""
from collections import OrderedDict
from decimal import Decimal

import httpx
import pytest

from app.services.ai import shopping_search as search


@pytest.mark.asyncio
async def test_disabled_provider_never_called(monkeypatch):
    monkeypatch.setattr(search.settings, "ASSISTANT_SHOPPING_SEARCH_ENABLED", False)
    assert await search.search_products("smartphone", Decimal("25000")) is None


@pytest.mark.asyncio
async def test_provider_filters_and_cache(monkeypatch):
    monkeypatch.setattr(search.settings, "ASSISTANT_SHOPPING_SEARCH_ENABLED", True)
    monkeypatch.setattr(search.settings, "SERPAPI_API_KEY", "synthetic-not-a-real-key")
    monkeypatch.setattr(search.settings, "ASSISTANT_SHOPPING_DAILY_REQUESTS", 1)
    monkeypatch.setattr(search, "_CACHE", OrderedDict())
    monkeypatch.setattr(search, "_day", "")
    monkeypatch.setattr(search, "_count", 0)
    monkeypatch.setattr(search, "_next_request", 0.0)
    calls = []
    class Fake:
        def __init__(self, **kwargs):
            assert kwargs["follow_redirects"] is False
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def get(self, url, params):
            calls.append((url, params["q"]))
            base = {"title": "Fixture Smartphone A", "source": "Fixture seller",
                    "price": "₹19,999", "extracted_price": 19999,
                    "product_link": "https://www.amazon.in/dp/FIXTURE"}
            return httpx.Response(200, json={"search_metadata": {"status": "Success"}, "shopping_results": [
                base,
                dict(base, title="Fixture overpriced", price="₹35,000", extracted_price=35000),
                dict(base, title="Fixture foreign currency", price="$199", extracted_price=199),
                dict(base, title="Fixture accessory case only", product_link="https://www.amazon.in/dp/CASE"),
                dict(base, title="Fixture unsafe link", product_link="https://untrusted.example/item"),
            ]})
    monkeypatch.setattr(search.httpx, "AsyncClient", Fake)
    out = await search.search_products("smartphone", Decimal("25000"))
    assert out is not None
    reply, sources = out
    assert len(sources) == 1 and "Fixture Smartphone A" in reply
    assert "₹19,999.00" in reply and "not a definitive ranking" in reply
    assert sources[0]["kind"] == "shopping_search_result"
    assert await search.search_products("smartphone", Decimal("25000")) == out
    assert await search.search_products("laptop", Decimal("50000")) is None
    assert len(calls) == 1 and calls[0][1] == "new smartphone under INR 25000 India"


@pytest.mark.asyncio
async def test_assistant_routes_retrieved_results(client, monkeypatch):
    async def fixture(product, budget):
        assert product == "smartphone" and budget == Decimal("25000")
        return "Synthetic test response", [{"title": "Fixture", "url": "https://www.amazon.in/dp/FIXTURE",
                                           "kind": "shopping_search_result", "retrieved_at": "2026-12-08T00:00:00+00:00"}]
    monkeypatch.setattr("app.services.ai.assistant.search_products", fixture)
    response = await client.post("/api/v1/assistant/chat", json={
        "message": "Best phone under ₹25000?", "allow_public_lookup": True})
    assert response.status_code == 200
    assert response.json()["knowledge"]["mode"] == "shopping_search"
    assert response.json()["recommendations"] is None


def test_provider_request_log_does_not_expose_key():
    import logging
    record = logging.LogRecord('httpx', logging.INFO, '', 0, 'GET %s', ('https://serpapi.com/search.json?api_key=synthetic-secret',), None)
    assert not search._ProviderCredentialFilter().filter(record)
    safe = logging.LogRecord('httpx', logging.INFO, '', 0, 'GET https://example.org/', (), None)
    assert search._ProviderCredentialFilter().filter(safe)
