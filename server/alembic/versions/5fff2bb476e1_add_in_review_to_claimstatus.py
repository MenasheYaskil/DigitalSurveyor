"""add_in_review_to_claimstatus

Revision ID: 5fff2bb476e1
Revises: 3d5186dc4d90
Create Date: 2026-01-08 19:37:36.931524

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5fff2bb476e1'
down_revision: Union[str, Sequence[str], None] = '3d5186dc4d90'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Use execute() to run raw SQL
    op.execute("ALTER TYPE claimstatus ADD VALUE IF NOT EXISTS 'IN_REVIEW'")


def downgrade() -> None:
    """Downgrade schema."""
    # Postgres does not support removing enum values easily
    pass
