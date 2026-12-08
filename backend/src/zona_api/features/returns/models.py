from datetime import datetime
from decimal import Decimal

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, Identity, Index, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from zona_api.db.base import Base


class SaleReturn(Base):
    __tablename__ = "sale_returns"
    __table_args__ = (
        CheckConstraint("refund_total > 0", name="ck_sale_returns_refund_positive"),
        CheckConstraint("refund_method IN ('CASH', 'NEQUI', 'LLAVE', 'BANCOLOMBIA', 'ADDI', 'SISTECREDITO', 'DATAPHONE')", name="ck_sale_returns_method"),
        Index("ix_sale_returns_sale_created", "sale_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    sale_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("sales.id", ondelete="RESTRICT"), nullable=False)
    registered_by: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    refund_method: Mapped[str] = mapped_column(String(24), nullable=False)
    refund_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    sale = relationship("Sale", lazy="joined")
    registered_by_user = relationship("User", foreign_keys=[registered_by], lazy="joined")
    items: Mapped[list["SaleReturnItem"]] = relationship(back_populates="sale_return", cascade="all, delete-orphan", order_by="SaleReturnItem.id", lazy="selectin")

    @property
    def registered_by_name(self) -> str:
        return self.registered_by_user.full_name if self.registered_by_user else ""

    @property
    def receipt_number(self) -> str:
        return self.sale.receipt_number if self.sale else ""


class SaleReturnItem(Base):
    __tablename__ = "sale_return_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_sale_return_items_quantity_positive"),
        CheckConstraint("unit_refund > 0 AND line_total > 0", name="ck_sale_return_items_amount_positive"),
        UniqueConstraint("return_id", "sale_item_id", name="uq_sale_return_items_return_sale_item"),
        Index("ix_sale_return_items_sale_item", "sale_item_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    return_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("sale_returns.id", ondelete="CASCADE"), nullable=False)
    sale_item_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("sale_items.id", ondelete="RESTRICT"), nullable=False)
    product_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    quantity: Mapped[int] = mapped_column(nullable=False)
    unit_refund: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    restocked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="true")

    sale_return: Mapped[SaleReturn] = relationship(back_populates="items")
    sale_item = relationship("SaleItem", lazy="joined")
    product = relationship("Product", lazy="joined")
