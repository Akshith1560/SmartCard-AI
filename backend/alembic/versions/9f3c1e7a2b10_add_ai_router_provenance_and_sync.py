"""add_ai_router_provenance_and_sync

Revision ID: 9f3c1e7a2b10
Revises: 270f082e1986
Create Date: 2026-11-30 12:30:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy import Text
from sqlalchemy.dialects import postgresql

revision: str = "9f3c1e7a2b10"
down_revision: Union[str, None] = "270f082e1986"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ai_model_configs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("provider", sa.String(length=40), nullable=False),
        sa.Column("model_id", sa.String(length=120), nullable=False),
        sa.Column("display_name", sa.String(length=160), nullable=False),
        sa.Column("model_version", sa.String(length=60), nullable=False),
        sa.Column("complexity_tier", sa.String(length=20), nullable=False),
        sa.Column("priority", sa.Integer(), nullable=False),
        sa.Column("is_enabled", sa.Boolean(), nullable=False),
        sa.Column("cost_per_1k_tokens_inr", sa.Numeric(precision=10, scale=4), nullable=False),
        sa.Column("max_latency_ms", sa.Integer(), nullable=False),
        sa.Column("supports_structured_output", sa.Boolean(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_ai_model_configs")),
        sa.UniqueConstraint("model_id", name=op.f("uq_ai_model_configs_model_id")),
    )
    op.create_index(op.f("ix_ai_model_configs_complexity_tier"), "ai_model_configs", ["complexity_tier"], unique=False)
    op.create_index(op.f("ix_ai_model_configs_provider"), "ai_model_configs", ["provider"], unique=False)

    op.create_table(
        "ai_model_invocations",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("agent_name", sa.String(length=80), nullable=False),
        sa.Column("task_complexity", sa.String(length=20), nullable=False),
        sa.Column("model_config_id", sa.Uuid(), nullable=True),
        sa.Column("provider", sa.String(length=40), nullable=False),
        sa.Column("model_id", sa.String(length=120), nullable=False),
        sa.Column("model_version", sa.String(length=60), nullable=False),
        sa.Column("fallback_used", sa.Boolean(), nullable=False),
        sa.Column("fallback_reason", sa.String(length=255), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=False),
        sa.Column("quality_score", sa.Numeric(precision=4, scale=2), nullable=False),
        sa.Column("grounding_verified", sa.Boolean(), nullable=False),
        sa.Column("pii_redacted", sa.Boolean(), nullable=False),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["model_config_id"], ["ai_model_configs.id"], name=op.f("fk_ai_model_invocations_model_config_id_ai_model_configs")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_ai_model_invocations")),
    )
    op.create_index(op.f("ix_ai_model_invocations_agent_name"), "ai_model_invocations", ["agent_name"], unique=False)
    op.create_index(op.f("ix_ai_model_invocations_created_at"), "ai_model_invocations", ["created_at"], unique=False)

    op.create_table(
        "financial_data_review_queue",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("entity_type", sa.String(length=40), nullable=False),
        sa.Column("entity_id", sa.Uuid(), nullable=True),
        sa.Column("entity_label", sa.String(length=255), nullable=False),
        sa.Column("source_tier", sa.String(length=50), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=True),
        sa.Column("candidate_payload", sa.JSON().with_variant(postgresql.JSONB(astext_type=Text()), "postgresql"), nullable=False),
        sa.Column("conflict_reason", sa.Text(), nullable=False),
        sa.Column("confidence_status", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=30), nullable=False),
        sa.Column("reviewer_id", sa.Uuid(), nullable=True),
        sa.Column("reviewer_notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["reviewer_id"], ["users.id"], name=op.f("fk_financial_data_review_queue_reviewer_id_users")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_financial_data_review_queue")),
    )
    op.create_index(op.f("ix_financial_data_review_queue_entity_id"), "financial_data_review_queue", ["entity_id"], unique=False)
    op.create_index(op.f("ix_financial_data_review_queue_entity_type"), "financial_data_review_queue", ["entity_type"], unique=False)
    op.create_index(op.f("ix_financial_data_review_queue_status"), "financial_data_review_queue", ["status"], unique=False)

    op.create_table(
        "sync_checkpoints",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("device_id", sa.String(length=120), nullable=False),
        sa.Column("platform", sa.String(length=20), nullable=False),
        sa.Column("state_version", sa.Integer(), nullable=False),
        sa.Column("preferences_hash", sa.String(length=64), nullable=False),
        sa.Column("wallet_count", sa.Integer(), nullable=False),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name=op.f("fk_sync_checkpoints_user_id_users")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sync_checkpoints")),
    )
    op.create_index(op.f("ix_sync_checkpoints_user_id"), "sync_checkpoints", ["user_id"], unique=False)

    op.add_column("card_products", sa.Column("effective_from", sa.DateTime(timezone=True), nullable=True))
    op.add_column("card_products", sa.Column("effective_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("card_products", sa.Column("source_tier", sa.String(length=40), server_default="TIER_1_OFFICIAL_BANK", nullable=False))
    op.add_column("card_products", sa.Column("source_url", sa.Text(), nullable=True))
    op.add_column("card_products", sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("card_products", sa.Column("data_confidence_status", sa.String(length=30), server_default="VERIFIED", nullable=False))
    op.add_column("card_products", sa.Column("fx_markup_pct", sa.Numeric(precision=5, scale=2), server_default="3.50", nullable=False))
    op.add_column("card_products", sa.Column("foreign_txn_fee_note", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("card_products", "foreign_txn_fee_note")
    op.drop_column("card_products", "fx_markup_pct")
    op.drop_column("card_products", "data_confidence_status")
    op.drop_column("card_products", "verified_at")
    op.drop_column("card_products", "source_url")
    op.drop_column("card_products", "source_tier")
    op.drop_column("card_products", "effective_until")
    op.drop_column("card_products", "effective_from")

    op.drop_index(op.f("ix_sync_checkpoints_user_id"), table_name="sync_checkpoints")
    op.drop_table("sync_checkpoints")

    op.drop_index(op.f("ix_financial_data_review_queue_status"), table_name="financial_data_review_queue")
    op.drop_index(op.f("ix_financial_data_review_queue_entity_type"), table_name="financial_data_review_queue")
    op.drop_index(op.f("ix_financial_data_review_queue_entity_id"), table_name="financial_data_review_queue")
    op.drop_table("financial_data_review_queue")

    op.drop_index(op.f("ix_ai_model_invocations_created_at"), table_name="ai_model_invocations")
    op.drop_index(op.f("ix_ai_model_invocations_agent_name"), table_name="ai_model_invocations")
    op.drop_table("ai_model_invocations")

    op.drop_index(op.f("ix_ai_model_configs_provider"), table_name="ai_model_configs")
    op.drop_index(op.f("ix_ai_model_configs_complexity_tier"), table_name="ai_model_configs")
    op.drop_table("ai_model_configs")
