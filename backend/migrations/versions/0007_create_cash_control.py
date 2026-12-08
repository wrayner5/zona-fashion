"""Create cash sessions and cash movements, including cash sale receipts.

Revision ID: 0007_create_cash_control
Revises: 0006_sales_custom_price_discount
Create Date: 2026-12-02
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0007_create_cash_control"
down_revision: Union[str, None] = "0006_sales_custom_price_discount"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "cash_sessions",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="OPEN", nullable=False),
        sa.Column("opening_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("opening_notes", sa.Text(), nullable=True),
        sa.Column("closing_cash_expected", sa.Numeric(12, 2), nullable=True),
        sa.Column("closing_cash_counted", sa.Numeric(12, 2), nullable=True),
        sa.Column("difference", sa.Numeric(12, 2), nullable=True),
        sa.Column("closing_notes", sa.Text(), nullable=True),
        sa.Column("opened_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('OPEN', 'CLOSED')", name="ck_cash_sessions_status"),
        sa.CheckConstraint("opening_amount >= 0", name="ck_cash_sessions_opening_nonnegative"),
        sa.CheckConstraint(
            "(status = 'OPEN' AND closed_at IS NULL AND closing_cash_expected IS NULL "
            "AND closing_cash_counted IS NULL AND difference IS NULL) OR "
            "(status = 'CLOSED' AND closed_at IS NOT NULL AND closing_cash_expected IS NOT NULL "
            "AND closing_cash_counted IS NOT NULL AND difference IS NOT NULL)",
            name="ck_cash_sessions_closing_consistency",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_cash_sessions_user_opened", "cash_sessions", ["user_id", "opened_at"])
    op.create_index("ix_cash_sessions_status_opened", "cash_sessions", ["status", "opened_at"])
    op.create_index(
        "uq_cash_sessions_one_open_per_user",
        "cash_sessions",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("status = 'OPEN'"),
    )

    op.create_table(
        "cash_movements",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("cash_session_id", sa.BigInteger(), nullable=False),
        sa.Column("registered_by", sa.BigInteger(), nullable=False),
        sa.Column("sale_payment_id", sa.BigInteger(), nullable=True),
        sa.Column("movement_type", sa.String(length=10), nullable=False),
        sa.Column("source", sa.String(length=20), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("movement_type IN ('IN', 'OUT')", name="ck_cash_movements_type"),
        sa.CheckConstraint("source IN ('SALE', 'MANUAL')", name="ck_cash_movements_source"),
        sa.CheckConstraint("amount > 0", name="ck_cash_movements_amount_positive"),
        sa.CheckConstraint(
            "(source = 'SALE' AND movement_type = 'IN' AND sale_payment_id IS NOT NULL) OR "
            "(source = 'MANUAL' AND sale_payment_id IS NULL)",
            name="ck_cash_movements_source_consistency",
        ),
        sa.ForeignKeyConstraint(["cash_session_id"], ["cash_sessions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["registered_by"], ["users.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["sale_payment_id"], ["sale_payments.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_cash_movements_session_created", "cash_movements", ["cash_session_id", "created_at"])
    op.create_index("ix_cash_movements_registered_by", "cash_movements", ["registered_by"])
    op.create_index(
        "uq_cash_movements_sale_payment",
        "cash_movements",
        ["sale_payment_id"],
        unique=True,
        postgresql_where=sa.text("sale_payment_id IS NOT NULL"),
    )


def downgrade() -> None:
    op.drop_index("uq_cash_movements_sale_payment", table_name="cash_movements")
    op.drop_index("ix_cash_movements_registered_by", table_name="cash_movements")
    op.drop_index("ix_cash_movements_session_created", table_name="cash_movements")
    op.drop_table("cash_movements")

    op.drop_index("uq_cash_sessions_one_open_per_user", table_name="cash_sessions")
    op.drop_index("ix_cash_sessions_status_opened", table_name="cash_sessions")
    op.drop_index("ix_cash_sessions_user_opened", table_name="cash_sessions")
    op.drop_table("cash_sessions")
