"""
SmartCard AI — Multi-Model AI Router, 10-Agent Orchestrator,
Financial Data Provenance Pipeline & Cross-Platform Sync APIs.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import get_current_admin_user, get_current_user, get_optional_current_user, is_user_minor
from app.db.base import get_db
from app.models.ai_ecosystem import (
    AIModelConfig,
    AIModelInvocation,
    FinancialDataReviewItem,
    SyncCheckpoint,
)
from app.models.audit import AuditLog
from app.models.banks import CardProduct
from app.models.payment_methods import PaymentMethod
from app.models.users import User
from app.services.ai.agents import AGENT_CATALOG, AgentOrchestrator, extract_query_context
from app.services.ai.router import (
    MultiModelRouter,
    inspect_and_redact_pii,
    probe_single_provider,
    provider_authorization_matrix,
)
from app.services.intelligence.data_pipeline import SOURCE_TIER_HIERARCHY, FinancialDataPipeline

router = APIRouter(prefix="/ecosystem-ai", tags=["Multi-Model AI, Provenance & Sync"])


class ModelConfigUpdateRequest(BaseModel):
    is_enabled: Optional[bool] = None
    priority: Optional[int] = Field(default=None, ge=1, le=100)
    complexity_tier: Optional[str] = Field(default=None, pattern=r"^(LOW|MEDIUM|HIGH)$")


class RoutePreviewRequest(BaseModel):
    complexity: str = Field(default="MEDIUM", pattern=r"^(LOW|MEDIUM|HIGH)$")
    preferred_provider: Optional[str] = None
    selected_model_id: Optional[str] = None
    sample_prompt: str = Field(default="Best card for ₹10,000 electronics purchase on Amazon", max_length=1000)


class AgentRunRequest(BaseModel):
    payload: dict[str, Any] = Field(default_factory=dict)
    preferred_provider: Optional[str] = None
    complexity_override: Optional[str] = Field(default=None, pattern=r"^(LOW|MEDIUM|HIGH)$")
    selected_model_id: Optional[str] = None
    allow_fallback: bool = True
    timeout_ms_override: Optional[int] = Field(default=None, ge=500, le=30000)


class ParseQueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000)


class ReviewEnqueueRequest(BaseModel):
    entity_type: str = Field(pattern=r"^(CARD_PRODUCT|OFFER|REWARD_PROGRAMME)$")
    entity_id: Optional[UUID] = None
    entity_label: str = Field(min_length=2, max_length=255)
    source_url: Optional[str] = None
    conflict_reason: str = Field(min_length=4, max_length=1000)
    candidate_payload: dict[str, Any] = Field(default_factory=dict)


class ReviewDecisionRequest(BaseModel):
    decision: str = Field(pattern=r"^(APPROVED|REJECTED)$")
    notes: Optional[str] = None


class SyncCheckpointRequest(BaseModel):
    device_id: str = Field(min_length=2, max_length=120)
    platform: str = Field(pattern=r"^(WEB|ANDROID|IOS)$")


async def _user_payment_methods(db: AsyncSession, user: Optional[User]) -> list[PaymentMethod]:
    if not user:
        return []
    res = await db.execute(
        select(PaymentMethod)
        .options(selectinload(PaymentMethod.bank), selectinload(PaymentMethod.card_product).selectinload(CardProduct.bank))
        .where(PaymentMethod.user_id == user.id, PaymentMethod.is_active == True)  # noqa: E712
    )
    return list(res.scalars().all())


@router.get("/providers/status")
async def get_provider_status(probe: bool = Query(default=False)):
    """
    Return truthful provider status. When `probe=true`, conducts live HTTP health checks
    without leaking credentials or marking unverified external providers operational.
    """
    if probe:
        import asyncio
        probed = await asyncio.gather(
            probe_single_provider("mock", live_probe=True),
            probe_single_provider("google", live_probe=True),
            probe_single_provider("openai", live_probe=True),
            probe_single_provider("ollama", live_probe=True),
        )
        providers = list(probed)
    else:
        providers = provider_authorization_matrix()

    return {
        "providers": providers,
        "source_hierarchy": [
            {"tier": t, "rank": r, "label": l} for t, r, l in SOURCE_TIER_HIERARCHY
        ],
    }


@router.post("/providers/{provider}/verify")
async def verify_provider_connectivity(provider: str):
    """Run an active live connection check for one AI provider without exposing API keys."""
    if provider not in ("mock", "google", "openai", "ollama"):
        raise HTTPException(status_code=400, detail=f"Unsupported provider '{provider}'.")
    return await probe_single_provider(provider, live_probe=True)


@router.get("/live-status")
async def get_live_engine_status(
    probe: bool = Query(default=False),
    db: AsyncSession = Depends(get_db),
):
    """
    Real-time backend, database, router, deterministic engine, provider, and agent health status.
    Reflects actual PostgreSQL/SQLite persistence and real last successful invocation.
    """
    import asyncio
    import time

    t0 = time.perf_counter()
    db_ok = True
    try:
        await db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False
    db_latency_ms = max(1, int((time.perf_counter() - t0) * 1000))

    models = (await db.execute(select(AIModelConfig))).scalars().all()
    enabled_models = [m for m in models if m.is_enabled]

    last_ok_res = await db.execute(
        select(AIModelInvocation)
        .where(AIModelInvocation.success == True)  # noqa: E712
        .order_by(AIModelInvocation.created_at.desc())
        .limit(1)
    )
    last_ok = last_ok_res.scalar_one_or_none()

    total_runs = (await db.execute(select(func.count(AIModelInvocation.id)))).scalar() or 0

    if probe:
        probed = await asyncio.gather(
            probe_single_provider("mock", live_probe=True),
            probe_single_provider("google", live_probe=True),
            probe_single_provider("openai", live_probe=True),
            probe_single_provider("ollama", live_probe=True),
        )
        providers = list(probed)
    else:
        providers = provider_authorization_matrix()

    external_operational = sum(1 for p in providers if p["provider"] != "mock" and p.get("operational"))
    external_configured = sum(1 for p in providers if p["provider"] != "mock" and p.get("configured"))

    return {
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "backend_available": True,
        "database_connected": db_ok,
        "database_latency_ms": db_latency_ms,
        "router_available": bool(enabled_models),
        "enabled_models_count": len(enabled_models),
        "deterministic_engine_available": True,
        "agents_ready_count": len(AGENT_CATALOG),
        "external_providers": providers,
        "external_configured_count": external_configured,
        "external_operational_count": external_operational,
        "total_logged_invocations": int(total_runs),
        "last_successful_invocation": (
            {
                "id": str(last_ok.id),
                "agent_name": last_ok.agent_name,
                "provider": last_ok.provider,
                "model_id": last_ok.model_id,
                "latency_ms": last_ok.latency_ms,
                "created_at": last_ok.created_at.isoformat(),
            }
            if last_ok
            else None
        ),
    }


@router.post("/parse-query")
async def parse_agent_query_endpoint(payload: ParseQueryRequest):
    """Synchronize natural language query into deterministic amount, merchant, currency & PII flags."""
    ctx = extract_query_context(payload.query)
    pii = inspect_and_redact_pii(payload.query)
    return {
        **ctx,
        "pii_detected": pii["pii_redacted"],
        "pii_categories_masked": pii["categories_masked"],
        "redacted_preview": pii["redacted_text"],
    }


@router.get("/models")
async def list_ai_models(db: AsyncSession = Depends(get_db)):
    router_svc = MultiModelRouter(db)
    models = await router_svc.list_models()
    return [
        {
            "id": str(m.id),
            "provider": m.provider,
            "model_id": m.model_id,
            "display_name": m.display_name,
            "model_version": m.model_version,
            "complexity_tier": m.complexity_tier,
            "priority": m.priority,
            "is_enabled": m.is_enabled,
            "cost_per_1k_tokens_inr": float(m.cost_per_1k_tokens_inr),
            "max_latency_ms": m.max_latency_ms,
            "supports_structured_output": m.supports_structured_output,
            "notes": m.notes,
        }
        for m in models
    ]


@router.put("/models/{model_config_id}")
async def update_ai_model(
    model_config_id: UUID,
    payload: ModelConfigUpdateRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(select(AIModelConfig).where(AIModelConfig.id == model_config_id))
    cfg = res.scalar_one_or_none()
    if not cfg:
        raise HTTPException(status_code=404, detail="Model configuration not found.")

    if payload.is_enabled is not None:
        cfg.is_enabled = payload.is_enabled
    if payload.priority is not None:
        cfg.priority = payload.priority
    if payload.complexity_tier is not None:
        cfg.complexity_tier = payload.complexity_tier.upper()

    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action="admin.ai_model.updated",
            resource_type="ai_model_config",
            resource_id=str(cfg.id),
            details={"is_enabled": cfg.is_enabled, "priority": cfg.priority, "tier": cfg.complexity_tier},
        )
    )
    await db.flush()
    return {
        "id": str(cfg.id),
        "model_id": cfg.model_id,
        "provider": cfg.provider,
        "is_enabled": cfg.is_enabled,
        "priority": cfg.priority,
        "complexity_tier": cfg.complexity_tier,
    }


@router.post("/route-preview")
async def preview_model_route(payload: RoutePreviewRequest, db: AsyncSession = Depends(get_db)):
    router_svc = MultiModelRouter(db)
    candidates = await router_svc.select_candidates(
        complexity=payload.complexity,
        preferred_provider=payload.preferred_provider,
        selected_model_id=payload.selected_model_id,
    )
    pii_info = inspect_and_redact_pii(payload.sample_prompt)
    routed = await router_svc.route_and_generate(
        agent_name="router_preview",
        user_prompt=payload.sample_prompt,
        grounded_facts="Grounded preview sample: Net Benefit ₹1,500.00 verified by deterministic engine.",
        complexity=payload.complexity,
        preferred_provider=payload.preferred_provider,
        selected_model_id=payload.selected_model_id,
        persist_telemetry=False,
    )
    return {
        "selected_provider": routed.provider,
        "selected_model": routed.model_id,
        "model_version": routed.model_version,
        "is_generative_ai": routed.is_generative_ai,
        "routing_rationale": routed.routing_rationale,
        "fallback_used": routed.fallback_used,
        "fallback_reason": routed.fallback_reason,
        "error_category": routed.error_category,
        "pii_redacted": routed.pii_redacted,
        "pii_categories_masked": pii_info["categories_masked"],
        "redacted_prompt_preview": pii_info["redacted_text"],
        "candidate_chain": [f"{c.provider}:{c.model_id}" for c in candidates],
        "attempt_log": routed.attempt_log,
    }


@router.get("/agents")
async def list_agents(db: AsyncSession = Depends(get_db)):
    return {"agents": AgentOrchestrator(db).list_agents()}


@router.post("/agents/{agent_name}/run")
async def run_specialized_agent(
    agent_name: str,
    payload: AgentRunRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db),
):
    methods = await _user_payment_methods(db, current_user)
    minor_mode = is_user_minor(current_user.date_of_birth) if current_user else False
    orchestrator = AgentOrchestrator(db)
    try:
        return await orchestrator.run_agent(
            agent_name=agent_name,
            payload=payload.payload,
            user_payment_methods=methods,
            is_minor=minor_mode,
            preferred_provider=payload.preferred_provider,
            complexity_override=payload.complexity_override,
            selected_model_id=payload.selected_model_id,
            allow_fallback=payload.allow_fallback,
            timeout_ms_override=payload.timeout_ms_override,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/invocations")
async def list_model_invocations(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=25, ge=1, le=100),
    agent_name: Optional[str] = Query(default=None),
    provider: Optional[str] = Query(default=None),
    complexity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    sort: str = Query(default="newest"),
    db: AsyncSession = Depends(get_db),
):
    import math

    stmt = select(AIModelInvocation)
    if agent_name and agent_name != "ALL":
        stmt = stmt.where(AIModelInvocation.agent_name == agent_name)
    if provider and provider != "ALL":
        stmt = stmt.where(AIModelInvocation.provider == provider)
    if complexity and complexity != "ALL":
        stmt = stmt.where(AIModelInvocation.task_complexity == complexity.upper())
    if status_filter == "SUCCESS":
        stmt = stmt.where(AIModelInvocation.success == True)  # noqa: E712
    elif status_filter == "FAILED":
        stmt = stmt.where(AIModelInvocation.success == False)  # noqa: E712
    elif status_filter == "FALLBACK":
        stmt = stmt.where(AIModelInvocation.fallback_used == True)  # noqa: E712

    if sort == "latency_desc":
        stmt = stmt.order_by(AIModelInvocation.latency_ms.desc())
    elif sort == "latency_asc":
        stmt = stmt.order_by(AIModelInvocation.latency_ms.asc())
    else:
        stmt = stmt.order_by(AIModelInvocation.created_at.desc())

    rows = list((await db.execute(stmt)).scalars().all())
    if search and search.strip():
        q = search.strip().lower()
        rows = [
            r for r in rows
            if q in r.agent_name.lower()
            or q in r.provider.lower()
            or q in r.model_id.lower()
            or (r.fallback_reason and q in r.fallback_reason.lower())
            or (r.error_category and q in r.error_category.lower())
            or (r.summary and q in r.summary.lower())
        ]

    total = len(rows)
    pages = max(1, math.ceil(total / limit))
    start = (page - 1) * limit
    sliced = rows[start : start + limit]

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "invocations": [
            {
                "id": str(r.id),
                "agent_name": r.agent_name,
                "task_complexity": r.task_complexity,
                "provider": r.provider,
                "requested_provider": r.requested_provider,
                "model_id": r.model_id,
                "model_version": r.model_version,
                "fallback_used": r.fallback_used,
                "fallback_reason": r.fallback_reason,
                "success": r.success,
                "error_category": r.error_category,
                "latency_ms": r.latency_ms,
                "prompt_tokens": r.prompt_tokens,
                "completion_tokens": r.completion_tokens,
                "total_tokens": r.total_tokens,
                "quality_score": float(r.quality_score),
                "grounding_verified": r.grounding_verified,
                "pii_redacted": r.pii_redacted,
                "tools_executed": r.tools_executed or [],
                "summary": r.summary,
                "created_at": r.created_at.isoformat(),
            }
            for r in sliced
        ],
    }


@router.get("/provenance/cards")
async def get_cards_with_provenance(
    limit: int = Query(default=40, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return {"cards": await FinancialDataPipeline(db).list_cards_with_provenance(limit=limit)}


@router.get("/provenance/quality-audit")
async def get_catalog_quality_audit(db: AsyncSession = Depends(get_db)):
    return await FinancialDataPipeline(db).audit_catalog_quality()


@router.get("/review-queue")
async def list_review_queue(
    status_filter: Optional[str] = Query(default=None),
    # Items hold users' raw research queries and candidate payloads: admins only.
    _admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    items = await FinancialDataPipeline(db).list_review_items(status_filter=status_filter)
    return {
        "items": [
            {
                "id": str(i.id),
                "entity_type": i.entity_type,
                "entity_id": str(i.entity_id) if i.entity_id else None,
                "entity_label": i.entity_label,
                "source_tier": i.source_tier,
                "source_url": i.source_url,
                "candidate_payload": i.candidate_payload,
                "conflict_reason": i.conflict_reason,
                "confidence_status": i.confidence_status,
                "status": i.status,
                "reviewer_notes": i.reviewer_notes,
                "created_at": i.created_at.isoformat(),
                "reviewed_at": i.reviewed_at.isoformat() if i.reviewed_at else None,
            }
            for i in items
        ]
    }


@router.post("/review-queue", status_code=status.HTTP_201_CREATED)
async def submit_review_item(
    payload: ReviewEnqueueRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pipe = FinancialDataPipeline(db)
    tier = pipe.classify_source_tier(payload.source_url)
    item = await pipe.enqueue_review(
        entity_type=payload.entity_type,
        entity_id=payload.entity_id,
        entity_label=payload.entity_label,
        source_tier=tier,
        source_url=payload.source_url,
        candidate_payload=payload.candidate_payload,
        conflict_reason=payload.conflict_reason,
    )
    return {"id": str(item.id), "status": item.status, "source_tier": item.source_tier}


@router.patch("/review-queue/{item_id}")
async def decide_review_item(
    item_id: UUID,
    payload: ReviewDecisionRequest,
    admin_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_db),
):
    item = await FinancialDataPipeline(db).resolve_review(
        item_id=item_id,
        decision=payload.decision,
        reviewer_id=admin_user.id,
        notes=payload.notes,
    )
    if not item:
        raise HTTPException(status_code=404, detail="Review item not found.")
    db.add(
        AuditLog(
            admin_id=admin_user.id,
            action=f"admin.review_queue.{payload.decision.lower()}",
            resource_type="financial_data_review",
            resource_id=str(item.id),
            details={"entity_label": item.entity_label, "notes": payload.notes},
        )
    )
    return {"id": str(item.id), "status": item.status, "confidence_status": item.confidence_status}


@router.get("/sync/checkpoints")
async def list_sync_checkpoints(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(SyncCheckpoint)
        .where(SyncCheckpoint.user_id == current_user.id)
        .order_by(SyncCheckpoint.last_synced_at.desc())
    )
    rows = res.scalars().all()
    return {
        "checkpoints": [
            {
                "id": str(r.id),
                "device_id": r.device_id,
                "platform": r.platform,
                "state_version": r.state_version,
                "preferences_hash": r.preferences_hash,
                "wallet_count": r.wallet_count,
                "last_synced_at": r.last_synced_at.isoformat(),
            }
            for r in rows
        ]
    }


@router.post("/sync/checkpoint")
async def record_sync_checkpoint(
    payload: SyncCheckpointRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pms = await _user_payment_methods(db, current_user)
    pref_blob = json.dumps(
        {
            "is_minor": is_user_minor(current_user.date_of_birth),
            "pm_ids": sorted([str(pm.id) for pm in pms]),
        },
        sort_keys=True,
    )
    pref_hash = hashlib.sha256(pref_blob.encode()).hexdigest()[:16]

    res = await db.execute(
        select(SyncCheckpoint).where(
            SyncCheckpoint.user_id == current_user.id,
            SyncCheckpoint.device_id == payload.device_id,
        )
    )
    cp = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if cp:
        cp.state_version += 1
        cp.platform = payload.platform
        cp.preferences_hash = pref_hash
        cp.wallet_count = len(pms)
        cp.last_synced_at = now
    else:
        cp = SyncCheckpoint(
            user_id=current_user.id,
            device_id=payload.device_id,
            platform=payload.platform,
            state_version=1,
            preferences_hash=pref_hash,
            wallet_count=len(pms),
            last_synced_at=now,
        )
        db.add(cp)
    await db.flush()
    return {
        "device_id": cp.device_id,
        "platform": cp.platform,
        "state_version": cp.state_version,
        "preferences_hash": cp.preferences_hash,
        "wallet_count": cp.wallet_count,
        "last_synced_at": cp.last_synced_at.isoformat(),
    }
