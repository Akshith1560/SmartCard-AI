"""
Phase 2 hardening tests:
- DB pool & startup production gating + /health metadata
- FinancialDataPipeline.classify_source_tier strict URL/hostname provenance (K-02)
- SecurityAndRateLimitMiddleware concurrency, rate-limiting, and Redis fallback (K-03)
"""
from __future__ import annotations

import asyncio
from unittest.mock import MagicMock, patch

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.config import settings
from app.db.base import _build_engine
from app.main import _should_bootstrap_db
from app.middleware.security_headers import SecurityAndRateLimitMiddleware
from app.services.intelligence.data_pipeline import FinancialDataPipeline


# ---------------------------------------------------------------------------
# 1. DB Pool & Startup Hardening + /health metadata
# ---------------------------------------------------------------------------


def test_build_engine_postgres_pool_and_timeouts(monkeypatch):
    monkeypatch.setattr(
        settings,
        "DATABASE_URL",
        "postgresql+asyncpg://user:pass@localhost:5432/smartcard_test",
    )
    with patch("app.db.base.create_async_engine") as mock_create:
        _build_engine()
        mock_create.assert_called_once()
        _, kwargs = mock_create.call_args
        assert kwargs["pool_pre_ping"] is True
        assert kwargs["pool_size"] == 10
        assert kwargs["max_overflow"] == 20
        assert kwargs["pool_recycle"] == 300
        assert kwargs["pool_timeout"] == 10
        assert kwargs["connect_args"] == {"timeout": 10, "command_timeout": 30}


def test_production_bootstrap_gating(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "AUTO_BOOTSTRAP_DB", False)
    assert _should_bootstrap_db() is False

    monkeypatch.setattr(settings, "AUTO_BOOTSTRAP_DB", True)
    assert _should_bootstrap_db() is True

    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "AUTO_BOOTSTRAP_DB", False)
    assert _should_bootstrap_db() is True


@pytest.mark.asyncio
async def test_health_exposes_non_sensitive_build_metadata(client: AsyncClient, monkeypatch):
    monkeypatch.setenv("GIT_SHA", "abc1234deadbeef")
    monkeypatch.setenv("BUILD_ID", "build-42")
    resp = await client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "healthy"
    assert body["version"] == settings.VERSION
    assert body["api_version"] == "v1"
    assert body["git_sha"] == "abc1234deadbeef"
    assert body["build_id"] == "build-42"
    # Never expose secrets or DB URLs
    serialized = str(body).lower()
    assert "sqlite" not in serialized
    assert "postgresql" not in serialized
    assert settings.SECRET_KEY.lower() not in serialized


# ---------------------------------------------------------------------------
# 2. Financial Source Provenance (K-02)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "url,expected_tier",
    [
        # Valid official issuer domains
        ("https://www.hdfcbank.com", "TIER_1_OFFICIAL_BANK"),
        ("https://hdfcbank.com/personal/pay/cards", "TIER_1_OFFICIAL_BANK"),
        ("https://www.sbicard.com/en/personal/credit-cards.page", "TIER_1_OFFICIAL_BANK"),
        ("https://www.icicibank.com/personal-banking/cards", "TIER_1_OFFICIAL_BANK"),
        ("https://www.rbi.org.in/", "TIER_1_OFFICIAL_BANK"),
        ("https://www.npci.org.in/what-we-do/upi/upi-autopay", "TIER_1_OFFICIAL_BANK"),
        ("https://www.online.citibank.co.in/credit-cards", "TIER_1_OFFICIAL_BANK"),
        # Official T&C PDFs on verified issuer domains
        ("https://www.hdfcbank.com/terms.pdf", "TIER_2_OFFICIAL_TC"),
        ("https://www.sbicard.com/sbi-card-en/assets/docs/pdf/mitc.pdf", "TIER_2_OFFICIAL_TC"),
        ("https://www.axisbank.com/terms-and-conditions", "TIER_2_OFFICIAL_TC"),
        # Authorized financial data providers
        ("https://www.amazon.in/b?node=123", "TIER_4_AUTHORIZED_PROVIDER"),
        ("https://flipkart.com/offers", "TIER_4_AUTHORIZED_PROVIDER"),
        # http:// rejection (even for official bank domains or T&C PDFs)
        ("http://www.hdfcbank.com", "TIER_5_SECONDARY"),
        ("http://www.hdfcbank.com/terms.pdf", "TIER_5_SECONDARY"),
        ("http://www.amazon.in/offers", "TIER_5_SECONDARY"),
        # Malformed / empty / None URLs
        (None, "TIER_5_SECONDARY"),
        ("", "TIER_5_SECONDARY"),
        ("   ", "TIER_5_SECONDARY"),
        ("not-a-url", "TIER_5_SECONDARY"),
        ("https://", "TIER_5_SECONDARY"),
        ("https:///terms.pdf", "TIER_5_SECONDARY"),
        ("ftp://www.hdfcbank.com/terms.pdf", "TIER_5_SECONDARY"),
        # Lookalike domains
        ("https://hdfcbank.com.evil.com", "TIER_5_SECONDARY"),
        ("https://hdfcbank.com.evil.com/terms.pdf", "TIER_5_SECONDARY"),
        ("https://evil-hdfcbank.com", "TIER_5_SECONDARY"),
        ("https://myhdfcbank.com/cards", "TIER_5_SECONDARY"),
        # Misleading paths on untrusted domains
        ("https://evil.com/hdfcbank.com/terms.pdf", "TIER_5_SECONDARY"),
        ("https://evil.com/terms/mitc.pdf", "TIER_5_SECONDARY"),
        ("https://random-blog.example.org/sbicard/mitc", "TIER_5_SECONDARY"),
    ],
)
def test_classify_source_tier_strict_provenance(url, expected_tier):
    assert FinancialDataPipeline.classify_source_tier(url) == expected_tier


# ---------------------------------------------------------------------------
# 3. Rate Limiting Concurrency & Redis Fallback (K-03)
# ---------------------------------------------------------------------------


def _make_rate_limited_app(redis_client=None) -> FastAPI:
    test_app = FastAPI()
    test_app.add_middleware(SecurityAndRateLimitMiddleware, redis_client=redis_client)

    @test_app.get("/api/v1/ping")
    async def ping():
        return {"ok": True}

    @test_app.get("/health")
    async def health():
        return {"status": "healthy"}

    return test_app


@pytest.mark.asyncio
async def test_rate_limit_concurrency_and_health_exemption(monkeypatch):
    monkeypatch.setattr(settings, "REDIS_URL", None)
    monkeypatch.setattr(settings, "RATE_LIMIT_PER_MINUTE", 5)

    test_app = _make_rate_limited_app()
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        responses = await asyncio.gather(*[ac.get("/api/v1/ping") for _ in range(8)])
        statuses = [r.status_code for r in responses]
        assert statuses.count(200) == 5
        assert statuses.count(429) == 3
        blocked = [r for r in responses if r.status_code == 429]
        assert all(r.headers.get("Retry-After") == "60" for r in blocked)

        # /health must remain exempt from rate limiting
        health_resps = await asyncio.gather(*[ac.get("/health") for _ in range(5)])
        assert all(r.status_code == 200 for r in health_resps)


@pytest.mark.asyncio
async def test_rate_limit_redis_error_falls_back_to_local_buckets(monkeypatch):
    monkeypatch.setattr(settings, "REDIS_URL", "redis://localhost:6379/0")
    monkeypatch.setattr(settings, "RATE_LIMIT_PER_MINUTE", 2)

    broken_redis = MagicMock()
    broken_redis.pipeline.side_effect = ConnectionError("Redis unavailable")

    test_app = _make_rate_limited_app(redis_client=broken_redis)
    transport = ASGITransport(app=test_app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        r1 = await ac.get("/api/v1/ping")
        r2 = await ac.get("/api/v1/ping")
        r3 = await ac.get("/api/v1/ping")
        assert (r1.status_code, r2.status_code, r3.status_code) == (200, 200, 429)
