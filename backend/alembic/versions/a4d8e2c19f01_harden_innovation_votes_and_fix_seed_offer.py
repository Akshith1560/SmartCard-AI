"""harden_innovation_votes_and_fix_seed_offer

Revision ID: a4d8e2c19f01
Revises: 9f3c1e7a2b10
Create Date: 2026-11-30 17:50:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a4d8e2c19f01"
down_revision: Union[str, None] = "9f3c1e7a2b10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "innovation_proposal_votes",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("proposal_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["proposal_id"],
            ["innovation_proposals.id"],
            name=op.f("fk_innovation_proposal_votes_proposal_id_innovation_proposals"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_innovation_proposal_votes_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_innovation_proposal_votes")),
        sa.UniqueConstraint("proposal_id", "user_id", name="uq_innovation_vote_proposal_user"),
    )
    op.create_index(
        op.f("ix_innovation_proposal_votes_proposal_id"),
        "innovation_proposal_votes",
        ["proposal_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_innovation_proposal_votes_user_id"),
        "innovation_proposal_votes",
        ["user_id"],
        unique=False,
    )

    # Fix seeded offer discrepancy where title states 7.5% but discount_value stored 14
    op.execute(
        sa.text(
            "UPDATE offers SET discount_value = 7.5 "
            "WHERE title = '[Demo] Yes Bank 7.5% Travel EMI Discount' AND discount_value = 14"
        )
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_innovation_proposal_votes_user_id"), table_name="innovation_proposal_votes")
    op.drop_index(op.f("ix_innovation_proposal_votes_proposal_id"), table_name="innovation_proposal_votes")
    op.drop_table("innovation_proposal_votes")
