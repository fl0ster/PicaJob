"""Jobs get ``link_key``, the normalized link the feed sync and manual adds compare by.

Not backfilled: existing jobs keep ``NULL`` and are matched by their exact ``link`` only.

Revision ID: 0024
Revises: 0023
Create Date: 2026-12-21
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0024"
down_revision: str | Sequence[str] | None = "0023"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # No backfill: jobs from before stay NULL and are still matched by their exact link.
    with op.batch_alter_table("jobs", schema=None) as batch_op:
        batch_op.add_column(sa.Column("link_key", sa.String(length=2048), nullable=True))
        batch_op.create_index("ix_jobs_tenant_link_key", ["tenant_id", "link_key"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("jobs", schema=None) as batch_op:
        batch_op.drop_index("ix_jobs_tenant_link_key")
        batch_op.drop_column("link_key")
