"""Create categories, products and inventory movements.

Revision ID: 0002_create_inventory
Revises: 0001_create_users
Create Date: 2026-11-27
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0002_create_inventory"
down_revision: Union[str, None] = "0001_create_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "categories",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("length(trim(name)) >= 2", name="ck_categories_name_length"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "uq_categories_name_lower",
        "categories",
        [sa.text("lower(name)")],
        unique=True,
    )
    op.create_index("ix_categories_is_active", "categories", ["is_active"], unique=False)

    op.create_table(
        "products",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("sku", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=140), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("category_id", sa.BigInteger(), nullable=False),
        sa.Column("size", sa.String(length=30), nullable=True),
        sa.Column("color", sa.String(length=40), nullable=True),
        sa.Column("purchase_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("sale_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("stock", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("min_stock", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("sku = upper(sku)", name="ck_products_sku_uppercase"),
        sa.CheckConstraint("length(trim(name)) >= 2", name="ck_products_name_length"),
        sa.CheckConstraint("purchase_price >= 0", name="ck_products_purchase_price_nonnegative"),
        sa.CheckConstraint("sale_price > 0", name="ck_products_sale_price_positive"),
        sa.CheckConstraint("stock >= 0", name="ck_products_stock_nonnegative"),
        sa.CheckConstraint("min_stock >= 0", name="ck_products_min_stock_nonnegative"),
        sa.ForeignKeyConstraint(["category_id"], ["categories.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("sku", name="uq_products_sku"),
    )
    op.create_index("ix_products_category_id", "products", ["category_id"], unique=False)
    op.create_index("ix_products_is_active", "products", ["is_active"], unique=False)
    op.create_index("ix_products_name", "products", ["name"], unique=False)
    op.create_index("ix_products_stock_min_stock", "products", ["stock", "min_stock"], unique=False)

    op.create_table(
        "inventory_movements",
        sa.Column("id", sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column("product_id", sa.BigInteger(), nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("movement_type", sa.String(length=20), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("stock_before", sa.Integer(), nullable=False),
        sa.Column("stock_after", sa.Integer(), nullable=False),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "movement_type IN ('ENTRY', 'EXIT', 'ADJUSTMENT')",
            name="ck_inventory_movements_type",
        ),
        sa.CheckConstraint("quantity <> 0", name="ck_inventory_movements_quantity_nonzero"),
        sa.CheckConstraint("stock_before >= 0", name="ck_inventory_movements_stock_before"),
        sa.CheckConstraint("stock_after >= 0", name="ck_inventory_movements_stock_after"),
        sa.CheckConstraint(
            "stock_after = stock_before + quantity",
            name="ck_inventory_movements_stock_balance",
        ),
        sa.CheckConstraint(
            "(movement_type = 'ENTRY' AND quantity > 0) OR "
            "(movement_type = 'EXIT' AND quantity < 0) OR "
            "(movement_type = 'ADJUSTMENT' AND quantity <> 0)",
            name="ck_inventory_movements_quantity_direction",
        ),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_inventory_movements_product_created",
        "inventory_movements",
        ["product_id", "created_at"],
        unique=False,
    )
    op.create_index("ix_inventory_movements_user_id", "inventory_movements", ["user_id"], unique=False)

    # Categorías iniciales propias del catálogo de Zona Fashion.
    categories = sa.table(
        "categories",
        sa.column("name", sa.String),
        sa.column("description", sa.String),
        sa.column("is_active", sa.Boolean),
    )
    op.bulk_insert(
        categories,
        [
            {"name": "Vestidos", "description": "Vestidos", "is_active": True},
            {"name": "Blusas", "description": "Blusas", "is_active": True},
            {"name": "Jeans", "description": "Jeans", "is_active": True},
            {"name": "Pantalones de tela", "description": "Pantalones de tela", "is_active": True},
            {"name": "Shorts", "description": "Shorts", "is_active": True},
        ],
    )


def downgrade() -> None:
    op.drop_index("ix_inventory_movements_user_id", table_name="inventory_movements")
    op.drop_index("ix_inventory_movements_product_created", table_name="inventory_movements")
    op.drop_table("inventory_movements")

    op.drop_index("ix_products_stock_min_stock", table_name="products")
    op.drop_index("ix_products_name", table_name="products")
    op.drop_index("ix_products_is_active", table_name="products")
    op.drop_index("ix_products_category_id", table_name="products")
    op.drop_table("products")

    op.drop_index("ix_categories_is_active", table_name="categories")
    op.drop_index("uq_categories_name_lower", table_name="categories")
    op.drop_table("categories")
