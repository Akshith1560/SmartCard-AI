"""
Tests for Multi-Model AI Router, 10 Tool-Grounded Agents,
Section 7 Financial Data Provenance, Human Review RBAC,
Cross-Platform Sync, PII Redaction, and Security Guards.
"""
from __future__ import annotations

import pytest
from httpx import AsyncClient

from app.core.config import DEFAULT_INSECURE_SECRET, Settings
from app.services.ai.agents import AGENT_CATALOG
from app.services.ai.router import (
    inspect_and_redact_pii,
    probe_single_provider,
    redact_pii,
    verify_numeric_grounding,
)


async def _login(client: AsyncClient, email: str, password: str) -> str:
    resp = await client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_pii_redaction_and_numeric_grounding():
    sample = "Use card 4111-2222-3333-4444 or upi aarav@okicici phone +919876543210 email aarav@example.com for ₹25,000"
    cleaned, changed = redact_pii(sample)
    assert changed is True
    assert "4111-2222-3333-4444" not in cleaned
    assert "aarav@okicici" not in cleaned
    assert "9876543210" not in cleaned
    assert "aarav@example.com" not in cleaned
    assert "₹25,000" in cleaned

    extended = (
        "My name is Rohan Sharma, Account No 987654321012, IFSC HDFC0001234, "
        "UTR REF8899001122, Address: Flat 4B MG Road Bengaluru 560001 for ₹18,500 purchase."
    )
    inspected = inspect_and_redact_pii(extended)
    assert inspected["pii_redacted"] is True
    assert "BANK_ACCOUNT" in inspected["categories_masked"]
    assert "IFSC" in inspected["categories_masked"]
    assert "TRANSACTION_REF" in inspected["categories_masked"]
    assert "PERSON_NAME" in inspected["categories_masked"]
    assert "ADDRESS" in inspected["categories_masked"]
    assert "987654321012" not in inspected["redacted_text"]
    assert "HDFC0001234" not in inspected["redacted_text"]
    assert "Rohan Sharma" not in inspected["redacted_text"]
    assert "₹18,500" in inspected["redacted_text"]

    facts = "Net Benefit ₹1,500.00, Final Payable ₹23,500.00."
    assert verify_numeric_grounding("Top card gives Net Benefit ₹1,500.00; pay ₹23,500.00.", facts) is True
    assert verify_numeric_grounding("Bonus forged ₹9,999.00!", facts) is False


def test_production_secret_safety_guard():
    unsafe = Settings(ENVIRONMENT="production", SECRET_KEY=DEFAULT_INSECURE_SECRET)
    with pytest.raises(RuntimeError):
        unsafe.validate_production_safety()

    safe = Settings(
        _env_file=None,
        ENVIRONMENT="production",
        SECRET_KEY="test-only-0123456789-abcdefgh-ABCDEFGH",
        DATABASE_URL="postgresql+asyncpg://test:test@localhost/test",
        ALLOWED_ORIGINS=["https://example.com"],
        DEBUG=False,
    )
    safe.validate_production_safety()


@pytest.mark.asyncio
async def test_provider_status_truthful_and_health_ready(client: AsyncClient):
    ready = await client.get("/health/ready")
    assert ready.status_code == 200
    assert ready.json()["database"] == "connected"

    prov = await client.get("/api/v1/ecosystem-ai/providers/status")
    assert prov.status_code == 200
    providers = {p["provider"]: p for p in prov.json()["providers"]}
    assert providers["mock"]["authorized"] is True
    assert providers["mock"]["status"] == "OPERATIONAL"
    # Without live keys set in test env, google/openai report missing key truthfully
    assert providers["google"]["status"] == "MISSING_API_KEY"


@pytest.mark.asyncio
async def test_router_fallback_and_invocation_telemetry(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    # Request google explicitly when no GEMINI_API_KEY is present -> must safely fallback to mock
    preview = await client.post(
        "/api/v1/ecosystem-ai/route-preview",
        json={
            "complexity": "HIGH",
            "preferred_provider": "google",
            "sample_prompt": "Check card for +919876543210 on ₹15,000 purchase",
        },
        headers=headers,
    )
    assert preview.status_code == 200
    pdata = preview.json()
    assert pdata["selected_provider"] == "mock"
    assert pdata["fallback_used"] is True
    assert pdata["pii_redacted"] is True


@pytest.mark.asyncio
async def test_all_10_specialized_agents_run_grounded(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    headers = {"Authorization": f"Bearer {token}"}

    listed = await client.get("/api/v1/ecosystem-ai/agents")
    assert listed.status_code == 200
    assert len(listed.json()["agents"]) == 10

    for spec in AGENT_CATALOG:
        resp = await client.post(
            f"/api/v1/ecosystem-ai/agents/{spec.name}/run",
            json={
                "payload": {
                    "query": "Best card for ₹25,000 on Amazon India? Annual Fee Rs 1000, 5% cashback capped at Rs 1000, forex markup 3.5%.",
                    "amount": 25000,
                    "merchant_name": "Amazon India",
                    "raw_text": "Annual Fee Rs 1000, 5% cashback capped at Rs 1000, forex markup 3.5%",
                    "claim": "Test claim from secondary blog",
                    "source_url": "https://example-blog.invalid/promo",
                }
            },
            headers=headers,
        )
        assert resp.status_code == 200, f"Agent {spec.name} failed: {resp.text}"
        body = resp.json()
        assert body["agent"] == spec.name
        assert body["routing_metadata"]["grounding_verified"] is True
        if spec.name == "quality_assurance":
            assert body["structured_output"]["passed"] is True
            assert body["structured_output"]["monotonic_net_benefit_ranking"] is True
            assert body["structured_output"]["accounting_identity_verified"] is True

    inv = await client.get("/api/v1/ecosystem-ai/invocations?limit=20")
    assert inv.status_code == 200
    assert len(inv.json()["invocations"]) >= 10


@pytest.mark.asyncio
async def test_provenance_audit_review_queue_rbac_and_sync(client: AsyncClient):
    user_token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    admin_token = await _login(client, "admin@smartcard.ai", "Admin@SmartCard2024")
    user_headers = {"Authorization": f"Bearer {user_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Audit endpoint
    audit = await client.get("/api/v1/ecosystem-ai/provenance/quality-audit")
    assert audit.status_code == 200
    assert audit.json()["total_cards"] >= 30

    # Enqueue review item as regular user
    enqueue = await client.post(
        "/api/v1/ecosystem-ai/review-queue",
        json={
            "entity_type": "CARD_PRODUCT",
            "entity_label": "HDFC Infinia Forex Clarification",
            "source_url": "https://www.hdfcbank.com/terms.pdf",
            "conflict_reason": "Verify 2% FX markup addendum.",
            "candidate_payload": {"fx_markup_pct": "2.00"},
        },
        headers=user_headers,
    )
    assert enqueue.status_code == 201
    review_id = enqueue.json()["id"]
    assert enqueue.json()["source_tier"] == "TIER_2_OFFICIAL_TC"

    # Regular user forbidden from resolving review queue or updating AI model config
    forb_rev = await client.patch(
        f"/api/v1/ecosystem-ai/review-queue/{review_id}",
        json={"decision": "APPROVED"},
        headers=user_headers,
    )
    assert forb_rev.status_code == 403

    models_res = await client.get("/api/v1/ecosystem-ai/models")
    first_model_id = models_res.json()[0]["id"]
    forb_mod = await client.put(
        f"/api/v1/ecosystem-ai/models/{first_model_id}",
        json={"priority": 2},
        headers=user_headers,
    )
    assert forb_mod.status_code == 403

    # Admin resolves review item and updates model priority
    ok_rev = await client.patch(
        f"/api/v1/ecosystem-ai/review-queue/{review_id}",
        json={"decision": "APPROVED", "notes": "Confirmed via MITC PDF"},
        headers=admin_headers,
    )
    assert ok_rev.status_code == 200
    assert ok_rev.json()["status"] == "APPROVED"

    ok_mod = await client.put(
        f"/api/v1/ecosystem-ai/models/{first_model_id}",
        json={"priority": 1},
        headers=admin_headers,
    )
    assert ok_mod.status_code == 200

    # Cross-platform sync checkpoint versioning
    cp1 = await client.post(
        "/api/v1/ecosystem-ai/sync/checkpoint",
        json={"device_id": "pixel-8-akshith", "platform": "ANDROID"},
        headers=user_headers,
    )
    assert cp1.status_code == 200
    assert cp1.json()["state_version"] == 1

    cp2 = await client.post(
        "/api/v1/ecosystem-ai/sync/checkpoint",
        json={"device_id": "pixel-8-akshith", "platform": "ANDROID"},
        headers=user_headers,
    )
    assert cp2.status_code == 200
    assert cp2.json()["state_version"] == 2


@pytest.mark.asyncio
async def test_ai_router_live_status_query_sync_errors_and_telemetry_filters(client: AsyncClient, monkeypatch):
    import httpx
    from app.core.config import settings

    # 1. Live engine status & query parsing sync
    live = await client.get("/api/v1/ecosystem-ai/live-status")
    assert live.status_code == 200
    lj = live.json()
    assert lj["backend_available"] is True
    assert lj["database_connected"] is True
    assert lj["deterministic_engine_available"] is True
    assert lj["agents_ready_count"] == 10

    parsed = await client.post(
        "/api/v1/ecosystem-ai/parse-query",
        json={"query": "Best card for ₹42,500 on Flipkart? Call +919876543210"},
    )
    assert parsed.status_code == 200
    pj = parsed.json()
    assert pj["amount"] == 42500.0
    assert pj["merchant_name"] == "Flipkart"
    assert pj["pii_detected"] is True
    assert "9876543210" not in pj["redacted_preview"]

    # 2. Missing purchase amount on strict calculation agent returns 400 rather than silent fallback
    bad_run = await client.post(
        "/api/v1/ecosystem-ai/agents/reward_verification/run",
        json={"payload": {"query": "Check my card", "merchant_name": "Amazon India"}},
    )
    assert bad_run.status_code == 400
    assert "Purchase amount" in bad_run.json()["detail"]

    # 3. Complexity routing tiers & strict non-fallback failure reporting when external fails
    low_preview = await client.post(
        "/api/v1/ecosystem-ai/route-preview",
        json={"complexity": "LOW", "sample_prompt": "Verify ₹2,500 UPI"},
    )
    assert low_preview.status_code == 200
    assert low_preview.json()["selected_provider"] == "mock"
    assert low_preview.json()["is_generative_ai"] is False

    # Simulate invalid API key (HTTP 401) & Timeout via monkeypatched httpx.AsyncClient
    class _FakeResp401:
        status_code = 401
        text = "Unauthorized"

    class _FakeClient401:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, *args, **kwargs):
            return _FakeResp401()

        async def post(self, *args, **kwargs):
            return _FakeResp401()

    monkeypatch.setattr(settings, "OPENAI_API_KEY", "sk-invalid-test-key")
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient401)

    auth_fail = await probe_single_provider("openai", live_probe=True)
    assert auth_fail["status"] == "AUTHENTICATION_FAILED"

    strict_fail = await client.post(
        "/api/v1/ecosystem-ai/agents/quality_assurance/run",
        json={
            "preferred_provider": "openai",
            "complexity_override": "HIGH",
            "allow_fallback": False,
            "payload": {"amount": 10000, "merchant_name": "Flipkart"},
        },
    )
    assert strict_fail.status_code == 200
    sj = strict_fail.json()
    assert sj["routing_metadata"]["success"] is False
    assert sj["routing_metadata"]["error_category"] == "AUTHENTICATION_FAILED"
    assert sj["routing_metadata"]["grounding_verified"] is False

    # Timeout fallback path
    class _FakeClientTimeout(_FakeClient401):
        async def post(self, *args, **kwargs):
            raise httpx.TimeoutException("Timed out")

    monkeypatch.setattr(httpx, "AsyncClient", _FakeClientTimeout)
    timeout_fb = await client.post(
        "/api/v1/ecosystem-ai/agents/reward_verification/run",
        json={
            "preferred_provider": "openai",
            "complexity_override": "MEDIUM",
            "allow_fallback": True,
            "payload": {"amount": 2500, "merchant_name": "Amazon India"},
        },
    )
    assert timeout_fb.status_code == 200
    tf = timeout_fb.json()
    assert tf["routing_metadata"]["fallback_used"] is True
    assert tf["routing_metadata"]["error_category"] == "TIMEOUT"
    assert tf["routing_metadata"]["provider"] == "mock"
    assert tf["routing_metadata"]["is_generative_ai"] is False

    # 4. Telemetry filtering & pagination verification
    filtered_inv = await client.get(
        "/api/v1/ecosystem-ai/invocations?status_filter=FAILED&limit=5&sort=latency_desc"
    )
    assert filtered_inv.status_code == 200
    ij = filtered_inv.json()
    assert ij["total"] >= 1
    assert ij["invocations"][0]["error_category"] == "AUTHENTICATION_FAILED"


@pytest.mark.asyncio
async def test_official_source_origin_does_not_verify_submitted_claim(client: AsyncClient):
    token = await _login(client, "demo@smartcard.ai", "SmartCard@2024")
    response = await client.post(
        "/api/v1/ecosystem-ai/agents/financial_research/run",
        json={
            "payload": {
                "claim": "Synthetic test claim requiring independent evidence",
                "source_url": "https://www.hdfcbank.com/terms.pdf",
                "stage_for_review": False,
            }
        },
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    output = response.json()["structured_output"]
    assert output["source_tier"] == "TIER_2_OFFICIAL_TC"
    assert output["trusted_primary"] is True
    assert output["unverified_claim_detected"] is True
    assert output["staged_review_id"]
