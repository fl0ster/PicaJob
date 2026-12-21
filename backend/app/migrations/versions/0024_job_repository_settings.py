"""The job repository chosen on the Jobs page, and the category list it last offered.

An install that already synced keeps its repository: the URL its feed came from (the
``origin`` feed state) becomes the saved choice, so it does not depend on
``JOB_REPOSITORY_URL`` any more (docker-compose no longer sets it by default).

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
    op.create_table(
        "job_repository_settings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("tenant_id", sa.String(length=64), nullable=False),
        sa.Column("url", sa.Text(), nullable=True),
        sa.Column("token", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("job_repository_settings", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_job_repository_settings_tenant_id"), ["tenant_id"], unique=True)

    with op.batch_alter_table("job_category_settings", schema=None) as batch_op:
        batch_op.add_column(sa.Column("catalogue", sa.JSON(), nullable=True))
        batch_op.add_column(sa.Column("catalogue_origin", sa.Text(), nullable=True))

    # The token stays NULL: the server's JOB_REPOSITORY_TOKEN still applies while it names the
    # same address in JOB_REPOSITORY_URL (it is never sent to another one).
    # Normalized as the app stores addresses (no blanks, no trailing slash): the origin kept
    # JOB_REPOSITORY_URL as written, and the server's token goes only to that same address.
    # The origin itself too: the feed sync now compares it with the normalized address, and a
    # mismatch would read as a move (every cursor and feed posting id reset).
    op.execute("UPDATE feed_state SET value = RTRIM(TRIM(value), '/') WHERE stream = 'origin' AND value IS NOT NULL")
    op.execute(
        "INSERT INTO job_repository_settings (tenant_id, url, updated_at)"
        " SELECT tenant_id, value, CURRENT_TIMESTAMP FROM feed_state"
        " WHERE stream = 'origin' AND value IS NOT NULL AND value <> ''"
    )


def downgrade() -> None:
    with op.batch_alter_table("job_category_settings", schema=None) as batch_op:
        batch_op.drop_column("catalogue_origin")
        batch_op.drop_column("catalogue")

    with op.batch_alter_table("job_repository_settings", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_job_repository_settings_tenant_id"))

    op.drop_table("job_repository_settings")
