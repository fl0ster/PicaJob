"""Jobs get ``link_key``, the normalized link the feed sync and manual adds compare by.

Revision ID: 0024
Revises: 0023
Create Date: 2026-12-21
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

from app.services.links import link_key

revision: str = "0024"
down_revision: str | Sequence[str] | None = "0023"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("jobs", schema=None) as batch_op:
        batch_op.add_column(sa.Column("link_key", sa.String(length=2048), nullable=True))
    jobs = sa.table("jobs", sa.column("id", sa.Integer), sa.column("link", sa.String), sa.column("link_key", sa.String))
    bind = op.get_bind()
    rows = bind.execute(sa.select(jobs.c.id, jobs.c.link)).all()
    for job_id, link in rows:
        bind.execute(sa.update(jobs).where(jobs.c.id == job_id).values(link_key=link_key(link)))
    with op.batch_alter_table("jobs", schema=None) as batch_op:
        batch_op.alter_column("link_key", existing_type=sa.String(length=2048), nullable=False)
        batch_op.create_index("ix_jobs_tenant_link_key", ["tenant_id", "link_key"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("jobs", schema=None) as batch_op:
        batch_op.drop_index("ix_jobs_tenant_link_key")
        batch_op.drop_column("link_key")
