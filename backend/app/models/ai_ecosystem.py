"""
SmartCard AI — Models for Multi-Model AI Router, Quality Telemetry,
Human-in-the-Loop Financial Data Review Queue, and Cross-Platform Sync.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import GUID, JSONType


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AIModelConfig(Base):
    """Configurable registry for authorized AI providers and complexity-based routing."""
    __tablename__ = "ai_model_configs"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    provider: Mapped[str] = mapped_column(String(40), nullable=False, index=True)  # mock | google | openai | ollama
    model_id: Mapped[str] = mapped_column(String(120), nullable=False, unique=True)
    display_name: Mapped[str] = mapped_column(String(160), nullable=False)
    model_version: Mapped[str] = mapped_column(String(60), default="2026.1", nullable=False)
    complexity_tier: Mapped[str] = mapped_column(String(20), default="LOW", nullable=False, index=True)  # LOW | MEDIUM | HIGH
    priority: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    cost_per_1k_tokens_inr: Mapped[Decimal] = mapped_column(Numeric(10, 4), default=Decimal("0.0000"), nullable=False)
    max_latency_ms: Mapped[int] = mapped_column(Integer, default=4000, nullable=False)
    supports_structured_output: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class AIModelInvocation(Base):
    """Audit and quality telemetry log for every routed AI / agent call."""
    __tablename__ = "ai_model_invocations"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    agent_name: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    task_complexity: Mapped[str] = mapped_column(String(20), nullable=False)
    model_config_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        GUID, ForeignKey("ai_model_configs.id"), nullable=True
    )
    provider: Mapped[str] = mapped_column(String(40), nullable=False)
    requested_provider: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    model_id: Mapped[str] = mapped_column(String(120), nullable=False)
    model_version: Mapped[str] = mapped_column(String(60), nullable=False)
    fallback_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    fallback_reason: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    success: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    error_category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    prompt_tokens: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    completion_tokens: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    total_tokens: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    quality_score: Mapped[Decimal] = mapped_column(Numeric(4, 2), default=Decimal("1.00"), nullable=False)
    grounding_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    pii_redacted: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    tools_executed: Mapped[Optional[list]] = mapped_column(JSONType, nullable=True)
    summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)


class FinancialDataReviewItem(Base):
    """Human-in-the-loop review queue for uncertain or conflicting bank/card/offer rules (Section 7)."""
    __tablename__ = "financial_data_review_queue"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    entity_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)  # CARD_PRODUCT | OFFER | REWARD_PROGRAMME
    entity_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, nullable=True, index=True)
    entity_label: Mapped[str] = mapped_column(String(255), nullable=False)
    source_tier: Mapped[str] = mapped_column(String(50), nullable=False)  # TIER_1_OFFICIAL_BANK .. TIER_5_SECONDARY
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    candidate_payload: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    conflict_reason: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_status: Mapped[str] = mapped_column(String(30), default="NEEDS_HUMAN_REVIEW", nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="PENDING", nullable=False, index=True)  # PENDING | APPROVED | REJECTED
    reviewer_id: Mapped[Optional[uuid.UUID]] = mapped_column(GUID, ForeignKey("users.id"), nullable=True)
    reviewer_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class SyncCheckpoint(Base):
    """Cross-platform state synchronisation checkpoint across Web, Android and iOS clients."""
    __tablename__ = "sync_checkpoints"

    id: Mapped[uuid.UUID] = mapped_column(GUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(GUID, ForeignKey("users.id"), nullable=False, index=True)
    device_id: Mapped[str] = mapped_column(String(120), nullable=False)
    platform: Mapped[str] = mapped_column(String(20), nullable=False)  # WEB | ANDROID | IOS
    state_version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    preferences_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    wallet_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
