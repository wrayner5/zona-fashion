from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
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


class Purchase(Base):
    __tablename__ = "purchases"
    __table_args__ = (
        CheckConstraint(
            "status IN ('DRAFT', 'CONFIRMED', 'CANCELLED')",
            name="ck_purchases_status",
        ),
        CheckConstraint(
            "subtotal >= 0 AND total_amount >= 0",
            name="ck_purchases_amounts_nonnegative",
        ),
        Index("ix_purchases_supplier_date", "supplier_id", "purchase_date"),
        Index("ix_purchases_status_date", "status", "purchase_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    supplier_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("suppliers.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_by: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    invoice_number: Mapped[str | None] = mapped_column(String(60), nullable=True)
    purchase_date: Mapped[date] = mapped_column(Date, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="DRAFT", server_default="DRAFT"
    )
    subtotal: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00"), server_default="0"
    )
    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00"), server_default="0"
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    supplier = relationship("Supplier", lazy="joined")
    created_by_user = relationship("User", foreign_keys=[created_by], lazy="joined")
    items: Mapped[list["PurchaseItem"]] = relationship(
        back_populates="purchase",
        cascade="all, delete-orphan",
        order_by="PurchaseItem.id",
        lazy="selectin",
    )
    account_payable: Mapped["AccountPayable | None"] = relationship(
        back_populates="purchase", uselist=False, lazy="selectin"
    )
    inventory_movements = relationship(
        "InventoryMovement", back_populates="purchase", lazy="selectin"
    )

    @property
    def supplier_name(self) -> str:
        return self.supplier.name if self.supplier else ""

    @property
    def created_by_name(self) -> str:
        return self.created_by_user.full_name if self.created_by_user else ""


class PurchaseItem(Base):
    __tablename__ = "purchase_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_purchase_items_quantity_positive"),
        CheckConstraint("unit_cost >= 0", name="ck_purchase_items_unit_cost_nonnegative"),
        CheckConstraint("line_total >= 0", name="ck_purchase_items_line_total_nonnegative"),
        UniqueConstraint("purchase_id", "product_id", name="uq_purchase_items_purchase_product"),
        Index("ix_purchase_items_product_id", "product_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    purchase_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("purchases.id", ondelete="CASCADE"),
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
    unit_cost: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    line_total: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)

    purchase: Mapped[Purchase] = relationship(back_populates="items")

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


class AccountPayable(Base):
    __tablename__ = "accounts_payable"
    __table_args__ = (
        CheckConstraint(
            "status IN ('OPEN', 'PARTIAL', 'PAID')",
            name="ck_accounts_payable_status",
        ),
        CheckConstraint(
            "total_amount >= 0 AND paid_amount >= 0 AND balance >= 0",
            name="ck_accounts_payable_amounts_nonnegative",
        ),
        CheckConstraint(
            "balance = total_amount - paid_amount",
            name="ck_accounts_payable_balance_consistency",
        ),
        UniqueConstraint("purchase_id", name="uq_accounts_payable_purchase_id"),
        Index("ix_accounts_payable_supplier_status", "supplier_id", "status"),
        Index("ix_accounts_payable_due_date", "due_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    purchase_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("purchases.id", ondelete="RESTRICT"),
        nullable=False,
    )
    supplier_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("suppliers.id", ondelete="RESTRICT"),
        nullable=False,
    )
    total_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    paid_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00"), server_default="0"
    )
    balance: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="OPEN", server_default="OPEN")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )

    purchase: Mapped[Purchase] = relationship(back_populates="account_payable", lazy="joined")
    supplier = relationship("Supplier", lazy="joined")
    payments: Mapped[list["SupplierPayment"]] = relationship(
        back_populates="account_payable",
        cascade="all, delete-orphan",
        order_by="SupplierPayment.paid_at",
        lazy="selectin",
    )

    @property
    def supplier_name(self) -> str:
        return self.supplier.name if self.supplier else ""

    @property
    def invoice_number(self) -> str | None:
        return self.purchase.invoice_number if self.purchase else None

    @property
    def is_overdue(self) -> bool:
        return bool(self.balance > 0 and self.due_date and self.due_date < date.today())


class SupplierPayment(Base):
    __tablename__ = "supplier_payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_supplier_payments_amount_positive"),
        CheckConstraint(
            "payment_method IN ('CASH', 'BANK_TRANSFER', 'NEQUI', 'BANCOLOMBIA', 'OTHER')",
            name="ck_supplier_payments_method",
        ),
        Index("ix_supplier_payments_payable_paid_at", "account_payable_id", "paid_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    account_payable_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("accounts_payable.id", ondelete="RESTRICT"),
        nullable=False,
    )
    registered_by: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(30), nullable=False)
    reference: Mapped[str | None] = mapped_column(String(100), nullable=True)
    paid_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    account_payable: Mapped[AccountPayable] = relationship(back_populates="payments")
    registered_by_user = relationship("User", foreign_keys=[registered_by], lazy="joined")

    @property
    def registered_by_name(self) -> str:
        return self.registered_by_user.full_name if self.registered_by_user else ""
