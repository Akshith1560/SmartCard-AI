"""Add per-user JWT session version without invalidating existing accounts.

Revision ID: 51a7c0de2026
Revises: e4b9a1c7d204
"""
from alembic import op
import sqlalchemy as sa

revision = "51a7c0de2026"
down_revision = "e4b9a1c7d204"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("session_version", sa.Integer(), nullable=False, server_default=sa.text("0")))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("session_version")
