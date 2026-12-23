"""
Phase II production hardening regression tests:
- Domain-compatible HSTS header policy & full production security headers
- Sensitive route private, no-store cache protection
- Non-blocking background offer sync on FastAPI lifespan startup
"""
from __future__ import annotations

import asyncio
from unittest.mock import patch

import pytest
from httpx import AsyncClient

from app.core.config import settings
from app.main import app, lifespan
from app.middleware.security_headers import build_hsts_header


def test_build_hsts_header_defaults_to_shared_domain_safe_policy(monkeypatch):
    monkeypatch.delenv("HSTS_INCLUDE_SUBDOMAINS", raising=False)
    monkeypatch.delenv("HSTS_PRELOAD", raising=False)
    assert build_hsts_header() == "max-age=63072000"

    # preload without includeSubDomains is ignored per HSTS preload specification
    monkeypatch.setenv("HSTS_PRELOAD", "true")
    assert build_hsts_header() == "max-age=63072000"

    monkeypatch.setenv("HSTS_INCLUDE_SUBDOMAINS", "true")
    assert build_hsts_header() == "max-age=63072000; includeSubDomains; preload"


@pytest.mark.asyncio
async def test_production_security_headers_and_sensitive_no_store(client: AsyncClient, monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.delenv("HSTS_INCLUDE_SUBDOMAINS", raising=False)
    monkeypatch.delenv("HSTS_PRELOAD", raising=False)

    resp = await client.get("/api/v1/auth/capabilities")
    assert resp.status_code == 200
    assert resp.headers["strict-transport-security"] == "max-age=63072000"
    assert resp.headers["x-frame-options"] == "DENY"
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert resp.headers["permissions-policy"] == "camera=(), microphone=(), geolocation=(), payment=()"
    assert resp.headers["cross-origin-opener-policy"] == "same-origin"
    assert resp.headers["cross-origin-resource-policy"] == "same-site"
    assert resp.headers["x-permitted-cross-domain-policies"] == "none"
    assert resp.headers["content-security-policy"] == "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
    assert "private" in resp.headers["cache-control"]
    assert "no-store" in resp.headers["cache-control"]


@pytest.mark.asyncio
async def test_lifespan_does_not_block_startup_on_background_offer_sync(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "AUTO_BOOTSTRAP_DB", False)
    started = asyncio.Event()
    release = asyncio.Event()

    async def slow_sync():
        started.set()
        await release.wait()

    with patch.object(type(settings), "validate_production_safety"), patch(
        "app.main._run_background_offer_sync", side_effect=slow_sync
    ):
        async with lifespan(app):
            # Lifespan yielded immediately without waiting for slow_sync to complete
            await asyncio.wait_for(started.wait(), timeout=1.0)
            assert not release.is_set()
