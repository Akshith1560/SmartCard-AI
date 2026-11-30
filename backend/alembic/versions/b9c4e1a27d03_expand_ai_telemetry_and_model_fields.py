"""expand_ai_telemetry_and_model_fields

Revision ID: b9c4e1a27d03
Revises: a4d8e2c19f01
Create Date: 2026-11-30 18:15:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b9c4e1a27d03"
down_revision: Union[str, None] = "a4d8e2c19f01"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("ai_model_invocations", sa.Column("requested_provider", sa.String(length=40), nullable=True))
    op.add_column("ai_model_invocations", sa.Column("success", sa.Boolean(), server_default=sa.true(), nullable=False))
    op.add_column("ai_model_invocations", sa.Column("error_category", sa.String(length=80), nullable=True))
    op.add_column("ai_model_invocations", sa.Column("prompt_tokens", sa.Integer(), nullable=True))
    op.add_column("ai_model_invocations", sa.Column("completion_tokens", sa.Integer(), nullable=True))
    op.add_column("ai_model_invocations", sa.Column("total_tokens", sa.Integer(), nullable=True))
    op.add_column("ai_model_invocations", sa.Column("tools_executed", sa.JSON(), nullable=True))


def downgrade() -> None:
    op.drop_column("ai_model_invocations", "tools_executed")
    op.drop_column("ai_model_invocations", "total_tokens")
    op.drop_column("ai_model_invocations", "completion_tokens")
    op.drop_column("ai_model_invocations", "prompt_tokens")
    op.drop_column("ai_model_invocations", "error_category")
    op.drop_column("ai_model_invocations", "success")
    op.drop_column("ai_model_invocations", "requested_provider")
