"""Add user_sessions, user_phone_verifications, and widen TOTP/challenge columns.

Revision ID: 62b8d1ef3027
Revises: 51a7c0de2026
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "62b8d1ef3027"
down_revision = "51a7c0de2026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())
    is_pg = bind.dialect.name == "postgresql"
    uuid_type = sa.UUID(as_uuid=True) if is_pg else sa.String(36)

    if "user_sessions" not in existing_tables:
        op.create_table(
            "user_sessions",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("user_id", uuid_type, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("auth_method", sa.String(32), nullable=False),
            sa.Column("ip_address", sa.String(64), nullable=True),
            sa.Column("user_agent", sa.String(255), nullable=True),
            sa.Column("created_at", sa.BigInteger(), nullable=False),
            sa.Column("last_seen_at", sa.BigInteger(), nullable=False),
            sa.Column("expires_at", sa.BigInteger(), nullable=False),
            sa.Column("revoked_at", sa.BigInteger(), nullable=True),
        )
        op.create_index("ix_user_sessions_user_id", "user_sessions", ["user_id"])
        op.create_index("ix_user_sessions_expires_at", "user_sessions", ["expires_at"])

    if "user_phone_verifications" not in existing_tables:
        op.create_table(
            "user_phone_verifications",
            sa.Column("user_id", uuid_type, sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
            sa.Column("phone", sa.String(20), nullable=False, unique=True),
            sa.Column("verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("verified_at", sa.BigInteger(), nullable=True),
            sa.Column("updated_at", sa.BigInteger(), nullable=False),
        )
        op.create_index("ix_user_phone_verifications_phone", "user_phone_verifications", ["phone"], unique=True)

    with op.batch_alter_table("user_totp") as batch_op:
        batch_op.alter_column("secret_b32", existing_type=sa.String(64), type_=sa.String(255), existing_nullable=False)

    with op.batch_alter_table("auth_challenges") as batch_op:
        batch_op.alter_column("method", existing_type=sa.String(16), type_=sa.String(24), existing_nullable=False)


def downgrade() -> None:
    with op.batch_alter_table("auth_challenges") as batch_op:
        batch_op.alter_column("method", existing_type=sa.String(24), type_=sa.String(16), existing_nullable=False)

    with op.batch_alter_table("user_totp") as batch_op:
        batch_op.alter_column("secret_b32", existing_type=sa.String(255), type_=sa.String(64), existing_nullable=False)

    op.drop_table("user_phone_verifications")
    op.drop_table("user_sessions")
