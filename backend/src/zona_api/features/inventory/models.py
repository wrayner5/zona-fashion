from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from zona_api.db.base import Base


class Category(Base):
    __tablename__ = "categories"
    __table_args__ = (
        CheckConstraint("length(trim(name)) >= 2", name="ck_categories_name_length"),
        Index("ix_categories_is_active", "is_active"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    products: Mapped[list["Product"]] = relationship(back_populates="category")


Index("uq_categories_name_lower", func.lower(Category.name), unique=True)


class Product(Base):
    """Una fila representa un SKU/variante concreta de una prenda.

    Si una blusa se ofrece en tres tallas y dos colores, cada combinación
    comercializable tiene su propio SKU y su propio stock.
    """

    __tablename__ = "products"
    __table_args__ = (
        UniqueConstraint("sku", name="uq_products_sku"),
        CheckConstraint("sku = upper(sku)", name="ck_products_sku_uppercase"),
        CheckConstraint("length(trim(name)) >= 2", name="ck_products_name_length"),
        CheckConstraint("purchase_price >= 0", name="ck_products_purchase_price_nonnegative"),
        CheckConstraint("sale_price > 0", name="ck_products_sale_price_positive"),
        CheckConstraint("stock >= 0", name="ck_products_stock_nonnegative"),
        CheckConstraint("min_stock >= 0", name="ck_products_min_stock_nonnegative"),
        Index("ix_products_category_id", "category_id"),
        Index("ix_products_is_active", "is_active"),
        Index("ix_products_name", "name"),
        Index("ix_products_stock_min_stock", "stock", "min_stock"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    sku: Mapped[str] = mapped_column(String(40), nullable=False)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    category_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("categories.id", ondelete="RESTRICT"),
        nullable=False,
    )
    size: Mapped[str | None] = mapped_column(String(30), nullable=True)
    color: Mapped[str | None] = mapped_column(String(40), nullable=True)
    purchase_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    sale_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    min_stock: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    category: Mapped[Category] = relationship(back_populates="products", lazy="joined")
    movements: Mapped[list["InventoryMovement"]] = relationship(back_populates="product")

    @property
    def category_name(self) -> str:
        return self.category.name if self.category else ""


class InventoryMovement(Base):
    __tablename__ = "inventory_movements"
    __table_args__ = (
        CheckConstraint(
            "movement_type IN ('ENTRY', 'EXIT', 'ADJUSTMENT')",
            name="ck_inventory_movements_type",
        ),
        CheckConstraint("quantity <> 0", name="ck_inventory_movements_quantity_nonzero"),
        CheckConstraint("stock_before >= 0", name="ck_inventory_movements_stock_before"),
        CheckConstraint("stock_after >= 0", name="ck_inventory_movements_stock_after"),
        CheckConstraint(
            "stock_after = stock_before + quantity",
            name="ck_inventory_movements_stock_balance",
        ),
        CheckConstraint(
            "(movement_type = 'ENTRY' AND quantity > 0) OR "
            "(movement_type = 'EXIT' AND quantity < 0) OR "
            "(movement_type = 'ADJUSTMENT' AND quantity <> 0)",
            name="ck_inventory_movements_quantity_direction",
        ),
        Index("ix_inventory_movements_product_created", "product_id", "created_at"),
        Index("ix_inventory_movements_user_id", "user_id"),
        Index("ix_inventory_movements_purchase_id", "purchase_id"),
        Index("ix_inventory_movements_sale_id", "sale_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    product_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    purchase_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("purchases.id", ondelete="RESTRICT"),
        nullable=True,
    )
    sale_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("sales.id", ondelete="RESTRICT"),
        nullable=True,
    )
    movement_type: Mapped[str] = mapped_column(String(20), nullable=False)
    # ENTRY almacena positivo; EXIT almacena negativo; ADJUSTMENT admite ambos signos.
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    stock_before: Mapped[int] = mapped_column(Integer, nullable=False)
    stock_after: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    product: Mapped[Product] = relationship(back_populates="movements", lazy="joined")
    user: Mapped["User"] = relationship("User", lazy="joined")
    purchase: Mapped["Purchase | None"] = relationship(
        "Purchase", back_populates="inventory_movements"
    )
    sale: Mapped["Sale | None"] = relationship(
        "Sale", back_populates="inventory_movements"
    )

    @property
    def product_sku(self) -> str:
        return self.product.sku if self.product else ""

    @property
    def product_name(self) -> str:
        return self.product.name if self.product else ""

    @property
    def user_full_name(self) -> str:
        return self.user.full_name if self.user else ""
