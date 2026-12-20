"""Drop the "Buy me a coffee" prompt's state: the menu's foot always links there now.

Revision ID: 0022
Revises: 0021
Create Date: 2026-12-20
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0022"
down_revision: str | Sequence[str] | None = "0021"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("support_prompt", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_support_prompt_tenant_id"))
    op.drop_table("support_prompt")


def downgrade() -> None:
    op.create_table(
        "support_prompt",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("tenant_id", sa.String(length=64), nullable=False),
        sa.Column("first_shown_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("support_prompt", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_support_prompt_tenant_id"), ["tenant_id"], unique=True)
