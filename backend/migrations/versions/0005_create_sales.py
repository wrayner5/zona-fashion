"""Create POS sales, sale items and sale payments.

Revision ID: 0005_create_sales
Revises: 0004_create_purchases
Create Date: 2026-12-02
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0005_create_sales"
down_revision: Union[str, None] = "0004_create_purchases"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "sales",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("receipt_number", sa.String(length=30), nullable=False),
        sa.Column("sold_by", sa.BigInteger(), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="COMPLETED", nullable=False),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False),
        sa.Column("total_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("sold_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("voided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('COMPLETED', 'VOIDED')", name="ck_sales_status"),
        sa.CheckConstraint("subtotal > 0 AND total_amount > 0", name="ck_sales_amounts_positive"),
        sa.ForeignKeyConstraint(["sold_by"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("receipt_number", name="uq_sales_receipt_number"),
    )
    op.create_index("ix_sales_sold_at", "sales", ["sold_at"])
    op.create_index("ix_sales_status_sold_at", "sales", ["status", "sold_at"])
    op.create_index("ix_sales_sold_by", "sales", ["sold_by"])

    op.create_table(
        "sale_items",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("sale_id", sa.BigInteger(), nullable=False),
        sa.Column("product_id", sa.BigInteger(), nullable=False),
        sa.Column("sku_snapshot", sa.String(length=40), nullable=False),
        sa.Column("product_name_snapshot", sa.String(length=140), nullable=False),
        sa.Column("size_snapshot", sa.String(length=30), nullable=True),
        sa.Column("color_snapshot", sa.String(length=40), nullable=True),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price", sa.Numeric(12, 2), nullable=False),
        sa.Column("unit_cost", sa.Numeric(12, 2), nullable=False),
        sa.Column("line_total", sa.Numeric(12, 2), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_sale_items_quantity_positive"),
        sa.CheckConstraint("unit_price > 0", name="ck_sale_items_unit_price_positive"),
        sa.CheckConstraint("unit_cost >= 0", name="ck_sale_items_unit_cost_nonnegative"),
        sa.CheckConstraint("line_total > 0", name="ck_sale_items_line_total_positive"),
        sa.ForeignKeyConstraint(["sale_id"], ["sales.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("sale_id", "product_id", name="uq_sale_items_sale_product"),
    )
    op.create_index("ix_sale_items_product_id", "sale_items", ["product_id"])

    op.create_table(
        "sale_payments",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("sale_id", sa.BigInteger(), nullable=False),
        sa.Column("registered_by", sa.BigInteger(), nullable=False),
        sa.Column("payment_method", sa.String(length=20), nullable=False),
        sa.Column("amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("received_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("change_amount", sa.Numeric(12, 2), server_default="0", nullable=False),
        sa.Column("reference", sa.String(length=100), nullable=True),
        sa.Column("paid_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "payment_method IN ('CASH', 'NEQUI', 'LLAVE', 'BANCOLOMBIA', 'ADDI', 'SISTECREDITO', 'DATAPHONE')",
            name="ck_sale_payments_method",
        ),
        sa.CheckConstraint("amount > 0", name="ck_sale_payments_amount_positive"),
        sa.CheckConstraint("received_amount >= amount", name="ck_sale_payments_received_gte_amount"),
        sa.CheckConstraint("change_amount >= 0", name="ck_sale_payments_change_nonnegative"),
        sa.CheckConstraint("change_amount = received_amount - amount", name="ck_sale_payments_change_consistency"),
        sa.ForeignKeyConstraint(["sale_id"], ["sales.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["registered_by"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_sale_payments_sale_id", "sale_payments", ["sale_id"])

    # Cada salida de inventario de una venta queda vinculada a su venta de origen.
    op.add_column("inventory_movements", sa.Column("sale_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key(
        "fk_inventory_movements_sale_id",
        "inventory_movements",
        "sales",
        ["sale_id"],
        ["id"],
        ondelete="RESTRICT",
    )
    op.create_index("ix_inventory_movements_sale_id", "inventory_movements", ["sale_id"])


def downgrade() -> None:
    op.drop_index("ix_inventory_movements_sale_id", table_name="inventory_movements")
    op.drop_constraint("fk_inventory_movements_sale_id", "inventory_movements", type_="foreignkey")
    op.drop_column("inventory_movements", "sale_id")

    op.drop_index("ix_sale_payments_sale_id", table_name="sale_payments")
    op.drop_table("sale_payments")

    op.drop_index("ix_sale_items_product_id", table_name="sale_items")
    op.drop_table("sale_items")

    op.drop_index("ix_sales_sold_by", table_name="sales")
    op.drop_index("ix_sales_status_sold_at", table_name="sales")
    op.drop_index("ix_sales_sold_at", table_name="sales")
    op.drop_table("sales")
