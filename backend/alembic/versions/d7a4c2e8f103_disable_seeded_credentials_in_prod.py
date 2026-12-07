"""Disable and rotate seeded demo/admin credentials in production (K-06)."""

import secrets

from alembic import op
import sqlalchemy as sa

from app.core.config import settings
from app.core.security import get_password_hash

revision = "d7a4c2e8f103"
down_revision = "c3e8f1a4b290"
branch_labels = None
depends_on = None

SEEDED_EMAILS = (
    "demo@smartcard.ai",
    "admin@smartcard.ai",
    "upi.student@smartcard.ai",
)


def disable_seeded_accounts_in_connection(conn: sa.engine.Connection) -> None:
    stmt = sa.text(
        "UPDATE users SET is_active = false, hashed_password = :hp WHERE lower(email) = :email"
    )
    for email in SEEDED_EMAILS:
        rotated_hash = get_password_hash(secrets.token_urlsafe(32))
        conn.execute(stmt, {"hp": rotated_hash, "email": email})


def upgrade():
    if settings.ENVIRONMENT.strip().lower() != "production":
        return
    disable_seeded_accounts_in_connection(op.get_bind())


def downgrade():
    # Never restore insecure seeded credentials.
    pass
