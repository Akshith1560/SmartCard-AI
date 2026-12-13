"""Add idempotency_key and user-scoped uniqueness to cash_expense_records.

Revision ID: 73c9e2a41054
Revises: 62b8d1ef3027
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision = "73c9e2a41054"
down_revision = "62b8d1ef3027"
branch_labels = None
depends_on = None

INDEX_NAME = "uq_cash_expense_user_idempotency"


def upgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())
    if "cash_expense_records" not in existing_tables:
        return

    cols = {col["name"] for col in inspector.get_columns("cash_expense_records")}
    if "idempotency_key" not in cols:
        op.add_column(
            "cash_expense_records",
            sa.Column("idempotency_key", sa.String(128), nullable=True),
        )

    existing_indexes = {idx["name"] for idx in inspector.get_indexes("cash_expense_records")}
    existing_uniques = {uc["name"] for uc in inspector.get_unique_constraints("cash_expense_records")}
    if INDEX_NAME not in existing_indexes and INDEX_NAME not in existing_uniques:
        if bind.dialect.name == "postgresql":
            op.execute(
                sa.text(
                    f"CREATE UNIQUE INDEX IF NOT EXISTS {INDEX_NAME} "
                    "ON cash_expense_records (user_id, idempotency_key) "
                    "WHERE idempotency_key IS NOT NULL"
                )
            )
        else:
            op.create_index(
                INDEX_NAME,
                "cash_expense_records",
                ["user_id", "idempotency_key"],
                unique=True,
            )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)
    existing_tables = set(inspector.get_table_names())
    if "cash_expense_records" not in existing_tables:
        return

    existing_indexes = {idx["name"] for idx in inspector.get_indexes("cash_expense_records")}
    existing_uniques = {uc["name"] for uc in inspector.get_unique_constraints("cash_expense_records")}

    if bind.dialect.name == "postgresql":
        if INDEX_NAME in existing_uniques:
            op.drop_constraint(INDEX_NAME, "cash_expense_records", type_="unique")
        op.execute(sa.text(f"DROP INDEX IF EXISTS {INDEX_NAME}"))
    else:
        if INDEX_NAME in existing_indexes:
            op.drop_index(INDEX_NAME, table_name="cash_expense_records")
        elif INDEX_NAME in existing_uniques:
            with op.batch_alter_table("cash_expense_records") as batch_op:
                batch_op.drop_constraint(INDEX_NAME, type_="unique")

    cols = {col["name"] for col in inspector.get_columns("cash_expense_records")}
    if "idempotency_key" in cols:
        with op.batch_alter_table("cash_expense_records") as batch_op:
            batch_op.drop_column("idempotency_key")
