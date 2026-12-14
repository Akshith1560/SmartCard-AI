import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import AsyncMock

import httpx
import pytest

from app.core.config import settings
from app.db.base import AsyncSessionLocal, create_all_tables
from app.models.ai_ecosystem import AIModelConfig, AIModelInvocation
from app.models.offers import DiscountType, Offer, OfferType, VerificationStatus
from app.services.ai.router import MultiModelRouter
from app.services.offers.ingestion import OfferFreshnessService


@pytest.mark.asyncio
async def test_bundle59_daily_budget_blocks_paid_model_before_network_call(monkeypatch):
    network_called = {"flag": False}

    class _FailIfCalledClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            network_called["flag"] = True
            return httpx.Response(200, json={})

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(settings, "AI_DAILY_BUDGET_INR", 1.00)
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _FailIfCalledClient())

    await create_all_tables()
    model_id = f"gemini-budget-test-{uuid.uuid4().hex[:8]}"
    async with AsyncSessionLocal() as db:
        cfg = AIModelConfig(
            provider="google",
            model_id=model_id,
            display_name="Paid Budget Test Model",
            model_version="2.5",
            complexity_tier="MEDIUM",
            priority=1,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.5000"),
            max_latency_ms=4000,
        )
        db.add(cfg)
        await db.flush()

        # 2500 tokens * ₹0.50/1k = ₹1.25 spent today (>= ₹1.00 daily cap)
        inv = AIModelInvocation(
            agent_name="budget_test",
            task_complexity="MEDIUM",
            model_config_id=cfg.id,
            provider="google",
            model_id=model_id,
            model_version="2.5",
            success=True,
            total_tokens=2500,
            latency_ms=100,
        )
        db.add(inv)
        await db.flush()

        router = MultiModelRouter(db)
        monkeypatch.setattr(router, "list_models", AsyncMock(return_value=[cfg]))
        res = await router.route_and_generate(
            agent_name="budget_test",
            user_prompt="Summarize my ₹500.00 benefit",
            grounded_facts="Verified net benefit is ₹500.00.",
            complexity="MEDIUM",
            preferred_provider="google",
            selected_model_id=model_id,
            allow_fallback=False,
            persist_telemetry=False,
        )
        await db.rollback()

    assert network_called["flag"] is False
    assert res.success is False
    assert res.is_generative_ai is False
    assert res.error_category == "BUDGET_EXCEEDED"
    assert "exhausted" in (res.fallback_reason or "").lower()


@pytest.mark.asyncio
async def test_bundle59_zero_cost_model_not_blocked_by_paid_budget(monkeypatch):
    class _SuccessClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, *args, **kwargs):
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {"content": {"parts": [{"text": "Verified net benefit is ₹500.00."}]}, "finishReason": "STOP"}
                    ]
                },
            )

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "AIzaSyTestKey1234567890")
    monkeypatch.setattr(settings, "AI_DAILY_BUDGET_INR", 0.01)
    monkeypatch.setattr(httpx, "AsyncClient", lambda *a, **kw: _SuccessClient())

    await create_all_tables()
    async with AsyncSessionLocal() as db:
        free_cfg = AIModelConfig(
            provider="google",
            model_id="gemini-2.5-flash-free",
            display_name="Free Tier Gemini",
            model_version="2.5",
            complexity_tier="MEDIUM",
            priority=1,
            is_enabled=True,
            cost_per_1k_tokens_inr=Decimal("0.0000"),
            max_latency_ms=4000,
        )
        router = MultiModelRouter(db)
        monkeypatch.setattr(router, "list_models", AsyncMock(return_value=[free_cfg]))
        res = await router.route_and_generate(
            agent_name="budget_free_test",
            user_prompt="Explain ₹500.00 benefit",
            grounded_facts="Verified net benefit is ₹500.00.",
            complexity="MEDIUM",
            preferred_provider="google",
            selected_model_id="gemini-2.5-flash-free",
            allow_fallback=False,
            persist_telemetry=False,
        )

    assert res.success is True
    assert res.is_generative_ai is True


@pytest.mark.asyncio
async def test_bundle59_offer_freshness_sweep_expires_and_downgrades_stale_offers():
    await create_all_tables()
    now = datetime.now(timezone.utc)
    tag = uuid.uuid4().hex[:8]

    async with AsyncSessionLocal() as db:
        fresh_offer = Offer(
            title=f"Fresh 10% Instant Discount {tag}",
            description="Verified 2 days ago",
            offer_type=OfferType.INSTANT_DISCOUNT,
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal("10.00"),
            verification_status=VerificationStatus.VERIFIED,
            verified_at=now - timedelta(days=2),
            valid_from=now - timedelta(days=30),
            valid_until=now + timedelta(days=20),
            is_active=True,
        )
        stale_offer = Offer(
            title=f"Stale 10% Instant Discount {tag}",
            description="Verified 15 days ago",
            offer_type=OfferType.INSTANT_DISCOUNT,
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal("10.00"),
            verification_status=VerificationStatus.VERIFIED,
            verified_at=now - timedelta(days=15),
            valid_from=now - timedelta(days=30),
            valid_until=now + timedelta(days=20),
            is_active=True,
        )
        expired_offer = Offer(
            title=f"Expired Festival Cashback {tag}",
            description="Expired yesterday",
            offer_type=OfferType.CASHBACK,
            discount_type=DiscountType.PERCENTAGE,
            discount_value=Decimal("5.00"),
            verification_status=VerificationStatus.VERIFIED,
            verified_at=now - timedelta(days=1),
            valid_from=now - timedelta(days=30),
            valid_until=now - timedelta(days=1),
            is_active=True,
        )
        db.add_all([fresh_offer, stale_offer, expired_offer])
        await db.flush()

        svc = OfferFreshnessService(db)
        summary = await svc.run_freshness_sweep(now=now)

        assert fresh_offer.verification_status == VerificationStatus.VERIFIED
        assert fresh_offer.is_active is True

        assert stale_offer.verification_status == VerificationStatus.UNVERIFIED
        assert stale_offer.is_active is True

        assert expired_offer.verification_status == VerificationStatus.EXPIRED
        assert expired_offer.is_active is False

        assert summary["expired_count"] >= 1
        assert summary["downgraded_stale_count"] >= 1

        # Duplicate detection ignores punctuation differences
        dupes = await svc.find_potential_duplicates(f"Fresh 10% Instant Discount! ({tag})")
        assert any(d.id == fresh_offer.id for d in dupes)

        await db.rollback()
