from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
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


class Sale(Base):
    __tablename__ = "sales"
    __table_args__ = (
        CheckConstraint("status IN ('COMPLETED', 'VOIDED')", name="ck_sales_status"),
        CheckConstraint("subtotal > 0 AND total_amount > 0", name="ck_sales_amounts_positive"),
        CheckConstraint("discount_total >= 0 AND discount_total < subtotal", name="ck_sales_discount_total_valid"),
        CheckConstraint("total_amount = subtotal - discount_total", name="ck_sales_total_discount_consistency"),
        UniqueConstraint("receipt_number", name="uq_sales_receipt_number"),
        Index("ix_sales_sold_at", "sold_at"),
        Index("ix_sales_status_sold_at", "status", "sold_at"),
        Index("ix_sales_sold_by", "sold_by"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    receipt_number: Mapped[str] = mapped_column(String(30), nullable=False)
    sold_by: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="COMPLETED", server_default="COMPLETED"
    )
    subtotal: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    discount_total: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00"), server_default="0"
    )
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    sold_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    voided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    sold_by_user = relationship("User", foreign_keys=[sold_by], lazy="joined")
    items: Mapped[list["SaleItem"]] = relationship(
        back_populates="sale",
        order_by="SaleItem.id",
        lazy="selectin",
    )
    payments: Mapped[list["SalePayment"]] = relationship(
        back_populates="sale",
        order_by="SalePayment.id",
        lazy="selectin",
    )
    inventory_movements = relationship(
        "InventoryMovement", back_populates="sale", lazy="selectin"
    )

    @property
    def sold_by_name(self) -> str:
        return self.sold_by_user.full_name if self.sold_by_user else ""

    @property
    def change_amount(self) -> Decimal:
        return sum((payment.change_amount for payment in self.payments), Decimal("0.00"))


class SaleItem(Base):
    __tablename__ = "sale_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_sale_items_quantity_positive"),
        CheckConstraint("unit_price > 0", name="ck_sale_items_unit_price_positive"),
        CheckConstraint("minimum_price_snapshot > 0", name="ck_sale_items_minimum_price_positive"),
        CheckConstraint("discount_per_unit >= 0", name="ck_sale_items_discount_nonnegative"),
        CheckConstraint(
            "unit_price - discount_per_unit >= minimum_price_snapshot",
            name="ck_sale_items_net_price_gte_minimum",
        ),
        CheckConstraint(
            "line_total = (unit_price - discount_per_unit) * quantity",
            name="ck_sale_items_line_total_consistency",
        ),
        CheckConstraint("unit_cost >= 0", name="ck_sale_items_unit_cost_nonnegative"),
        CheckConstraint("line_total > 0", name="ck_sale_items_line_total_positive"),
        UniqueConstraint("sale_id", "product_id", name="uq_sale_items_sale_product"),
        Index("ix_sale_items_product_id", "product_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    sale_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("sales.id", ondelete="RESTRICT"),
        nullable=False,
    )
    product_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
    )
    sku_snapshot: Mapped[str] = mapped_column(String(40), nullable=False)
    product_name_snapshot: Mapped[str] = mapped_column(String(140), nullable=False)
    size_snapshot: Mapped[str | None] = mapped_column(String(30), nullable=True)
    color_snapshot: Mapped[str | None] = mapped_column(String(40), nullable=True)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    minimum_price_snapshot: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    discount_per_unit: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00"), server_default="0"
    )
    unit_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    sale: Mapped[Sale] = relationship(back_populates="items")

    @property
    def sku(self) -> str:
        return self.sku_snapshot

    @property
    def product_name(self) -> str:
        return self.product_name_snapshot

    @property
    def size(self) -> str | None:
        return self.size_snapshot

    @property
    def color(self) -> str | None:
        return self.color_snapshot

    @property
    def minimum_price(self) -> Decimal:
        return self.minimum_price_snapshot

    @property
    def net_unit_price(self) -> Decimal:
        return self.unit_price - self.discount_per_unit


class SalePayment(Base):
    __tablename__ = "sale_payments"
    __table_args__ = (
        CheckConstraint(
            "payment_method IN ('CASH', 'NEQUI', 'LLAVE', 'BANCOLOMBIA', 'ADDI', 'SISTECREDITO', 'DATAPHONE')",
            name="ck_sale_payments_method",
        ),
        CheckConstraint("amount > 0", name="ck_sale_payments_amount_positive"),
        CheckConstraint("received_amount >= amount", name="ck_sale_payments_received_gte_amount"),
        CheckConstraint("change_amount >= 0", name="ck_sale_payments_change_nonnegative"),
        CheckConstraint(
            "change_amount = received_amount - amount",
            name="ck_sale_payments_change_consistency",
        ),
        Index("ix_sale_payments_sale_id", "sale_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    sale_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("sales.id", ondelete="RESTRICT"),
        nullable=False,
    )
    registered_by: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    payment_method: Mapped[str] = mapped_column(String(20), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    received_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    change_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False, default=Decimal("0.00"))
    reference: Mapped[str | None] = mapped_column(String(100), nullable=True)
    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    sale: Mapped[Sale] = relationship(back_populates="payments")
    registered_by_user = relationship("User", foreign_keys=[registered_by], lazy="joined")

    @property
    def registered_by_name(self) -> str:
        return self.registered_by_user.full_name if self.registered_by_user else ""
