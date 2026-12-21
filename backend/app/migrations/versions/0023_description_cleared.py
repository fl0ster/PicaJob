"""Mark parse results whose description was cleared to save space (fetched back on demand).

Revision ID: 0023
Revises: 0022
Create Date: 2026-12-21
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0023"
down_revision: str | Sequence[str] | None = "0022"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("job_parse_results", schema=None) as batch_op:
        batch_op.add_column(sa.Column("description_cleared", sa.Boolean(), server_default="0", nullable=False))


def downgrade() -> None:
    with op.batch_alter_table("job_parse_results", schema=None) as batch_op:
        batch_op.drop_column("description_cleared")
