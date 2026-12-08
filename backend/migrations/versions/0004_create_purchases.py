"""Create purchases, accounts payable and supplier payments.

Revision ID: 0004_create_purchases
Revises: 0003_create_suppliers
Create Date: 2026-11-27
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0004_create_purchases"
down_revision: Union[str, None] = "0003_create_suppliers"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "purchases",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("supplier_id", sa.BigInteger(), nullable=False),
        sa.Column("created_by", sa.BigInteger(), nullable=False),
        sa.Column("invoice_number", sa.String(length=60), nullable=True),
        sa.Column("purchase_date", sa.Date(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="DRAFT", nullable=False),
        sa.Column("subtotal", sa.Numeric(12, 2), server_default="0", nullable=False),
        sa.Column("total_amount", sa.Numeric(12, 2), server_default="0", nullable=False),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('DRAFT', 'CONFIRMED', 'CANCELLED')", name="ck_purchases_status"),
        sa.CheckConstraint("subtotal >= 0 AND total_amount >= 0", name="ck_purchases_amounts_nonnegative"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_purchases_supplier_date", "purchases", ["supplier_id", "purchase_date"])
    op.create_index("ix_purchases_status_date", "purchases", ["status", "purchase_date"])

    op.create_table(
        "purchase_items",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("purchase_id", sa.BigInteger(), nullable=False),
        sa.Column("product_id", sa.BigInteger(), nullable=False),
        sa.Column("sku_snapshot", sa.String(length=40), nullable=False),
        sa.Column("product_name_snapshot", sa.String(length=140), nullable=False),
        sa.Column("size_snapshot", sa.String(length=30), nullable=True),
        sa.Column("color_snapshot", sa.String(length=40), nullable=True),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_cost", sa.Numeric(12, 2), nullable=False),
        sa.Column("line_total", sa.Numeric(12, 2), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_purchase_items_quantity_positive"),
        sa.CheckConstraint("unit_cost >= 0", name="ck_purchase_items_unit_cost_nonnegative"),
        sa.CheckConstraint("line_total >= 0", name="ck_purchase_items_line_total_nonnegative"),
        sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("purchase_id", "product_id", name="uq_purchase_items_purchase_product"),
    )
    op.create_index("ix_purchase_items_product_id", "purchase_items", ["product_id"])

    op.create_table(
        "accounts_payable",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("purchase_id", sa.BigInteger(), nullable=False),
        sa.Column("supplier_id", sa.BigInteger(), nullable=False),
        sa.Column("total_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("paid_amount", sa.Numeric(12, 2), server_default="0", nullable=False),
        sa.Column("balance", sa.Numeric(12, 2), nullable=False),
        sa.Column("due_date", sa.Date(), nullable=True),
        sa.Column("status", sa.String(length=20), server_default="OPEN", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('OPEN', 'PARTIAL', 'PAID')", name="ck_accounts_payable_status"),
        sa.CheckConstraint("total_amount >= 0 AND paid_amount >= 0 AND balance >= 0", name="ck_accounts_payable_amounts_nonnegative"),
        sa.CheckConstraint("balance = total_amount - paid_amount", name="ck_accounts_payable_balance_consistency"),
        sa.ForeignKeyConstraint(["purchase_id"], ["purchases.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("purchase_id", name="uq_accounts_payable_purchase_id"),
    )
    op.create_index("ix_accounts_payable_supplier_status", "accounts_payable", ["supplier_id", "status"])
    op.create_index("ix_accounts_payable_due_date", "accounts_payable", ["due_date"])

    op.create_table(
        "supplier_payments",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("account_payable_id", sa.BigInteger(), nullable=False),
        sa.Column("registered_by", sa.BigInteger(), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("payment_method", sa.String(length=30), nullable=False),
        sa.Column("reference", sa.String(length=100), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_supplier_payments_amount_positive"),
        sa.CheckConstraint("payment_method IN ('CASH', 'BANK_TRANSFER', 'NEQUI', 'BANCOLOMBIA', 'OTHER')", name="ck_supplier_payments_method"),
        sa.ForeignKeyConstraint(["account_payable_id"], ["accounts_payable.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["registered_by"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_supplier_payments_payable_paid_at", "supplier_payments", ["account_payable_id", "paid_at"])

    # Cada movimiento generado por una compra queda vinculado a su compra de origen.
    op.add_column("inventory_movements", sa.Column("purchase_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key(
        "fk_inventory_movements_purchase_id",
        "inventory_movements",
        "purchases",
        ["purchase_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index("ix_inventory_movements_purchase_id", "inventory_movements", ["purchase_id"])


def downgrade() -> None:
    op.drop_index("ix_inventory_movements_purchase_id", table_name="inventory_movements")
    op.drop_constraint("fk_inventory_movements_purchase_id", "inventory_movements", type_="foreignkey")
    op.drop_column("inventory_movements", "purchase_id")

    op.drop_index("ix_supplier_payments_payable_paid_at", table_name="supplier_payments")
    op.drop_table("supplier_payments")

    op.drop_index("ix_accounts_payable_due_date", table_name="accounts_payable")
    op.drop_index("ix_accounts_payable_supplier_status", table_name="accounts_payable")
    op.drop_table("accounts_payable")

    op.drop_index("ix_purchase_items_product_id", table_name="purchase_items")
    op.drop_table("purchase_items")

    op.drop_index("ix_purchases_status_date", table_name="purchases")
    op.drop_index("ix_purchases_supplier_date", table_name="purchases")
    op.drop_table("purchases")
