"""Create suppliers directory.

Revision ID: 0003_create_suppliers
Revises: 0002_create_inventory
Create Date: 2026-11-27
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0003_create_suppliers"
down_revision: Union[str, None] = "0002_create_inventory"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "suppliers",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("name", sa.String(length=140), nullable=False),
        sa.Column("tax_id", sa.String(length=30), nullable=True),
        sa.Column("contact_name", sa.String(length=120), nullable=True),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("email", sa.String(length=254), nullable=True),
        sa.Column("address", sa.String(length=255), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "length(trim(name)) >= 2",
            name="ck_suppliers_name_length",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_suppliers_is_active", "suppliers", ["is_active"], unique=False)
    op.create_index("ix_suppliers_name", "suppliers", ["name"], unique=False)
    op.create_index(
        "uq_suppliers_tax_id_lower",
        "suppliers",
        [sa.text("lower(tax_id)")],
        unique=True,
        postgresql_where=sa.text("tax_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("uq_suppliers_tax_id_lower", table_name="suppliers")
    op.drop_index("ix_suppliers_name", table_name="suppliers")
    op.drop_index("ix_suppliers_is_active", table_name="suppliers")
    op.drop_table("suppliers")
