"""Add editable POS prices and per-unit discounts.

Revision ID: 0006_sales_custom_price_discount
Revises: 0005_create_sales
Create Date: 2026-12-02
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0006_sales_custom_price_discount"
down_revision: Union[str, None] = "0005_create_sales"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # El precio configurado en Inventario pasa a ser el mínimo de venta.
    # Para ventas históricas, el precio mínimo se inicializa con su precio registrado.
    op.add_column(
        "sales",
        sa.Column("discount_total", sa.Numeric(12, 2), server_default="0", nullable=False),
    )
    op.add_column(
        "sale_items",
        sa.Column("minimum_price_snapshot", sa.Numeric(12, 2), nullable=True),
    )
    op.add_column(
        "sale_items",
        sa.Column("discount_per_unit", sa.Numeric(12, 2), server_default="0", nullable=False),
    )

    op.execute(
        "UPDATE sale_items SET minimum_price_snapshot = unit_price "
        "WHERE minimum_price_snapshot IS NULL"
    )
    op.alter_column("sale_items", "minimum_price_snapshot", nullable=False)

    op.create_check_constraint(
        "ck_sales_discount_total_valid",
        "sales",
        "discount_total >= 0 AND discount_total < subtotal",
    )
    op.create_check_constraint(
        "ck_sales_total_discount_consistency",
        "sales",
        "total_amount = subtotal - discount_total",
    )
    op.create_check_constraint(
        "ck_sale_items_minimum_price_positive",
        "sale_items",
        "minimum_price_snapshot > 0",
    )
    op.create_check_constraint(
        "ck_sale_items_discount_nonnegative",
        "sale_items",
        "discount_per_unit >= 0",
    )
    op.create_check_constraint(
        "ck_sale_items_net_price_gte_minimum",
        "sale_items",
        "unit_price - discount_per_unit >= minimum_price_snapshot",
    )
    op.create_check_constraint(
        "ck_sale_items_line_total_consistency",
        "sale_items",
        "line_total = (unit_price - discount_per_unit) * quantity",
    )


def downgrade() -> None:
    op.drop_constraint("ck_sale_items_line_total_consistency", "sale_items", type_="check")
    op.drop_constraint("ck_sale_items_net_price_gte_minimum", "sale_items", type_="check")
    op.drop_constraint("ck_sale_items_discount_nonnegative", "sale_items", type_="check")
    op.drop_constraint("ck_sale_items_minimum_price_positive", "sale_items", type_="check")
    op.drop_constraint("ck_sales_total_discount_consistency", "sales", type_="check")
    op.drop_constraint("ck_sales_discount_total_valid", "sales", type_="check")

    op.drop_column("sale_items", "discount_per_unit")
    op.drop_column("sale_items", "minimum_price_snapshot")
    op.drop_column("sales", "discount_total")
