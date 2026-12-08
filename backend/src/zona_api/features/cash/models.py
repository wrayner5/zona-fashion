from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from zona_api.db.base import Base


class CashSession(Base):
    __tablename__ = "cash_sessions"
    __table_args__ = (
        CheckConstraint("status IN ('OPEN', 'CLOSED')", name="ck_cash_sessions_status"),
        CheckConstraint("opening_amount >= 0", name="ck_cash_sessions_opening_nonnegative"),
        CheckConstraint(
            "(status = 'OPEN' AND closed_at IS NULL AND closing_cash_expected IS NULL "
            "AND closing_cash_counted IS NULL AND difference IS NULL) OR "
            "(status = 'CLOSED' AND closed_at IS NOT NULL AND closing_cash_expected IS NOT NULL "
            "AND closing_cash_counted IS NOT NULL AND difference IS NOT NULL)",
            name="ck_cash_sessions_closing_consistency",
        ),
        Index("ix_cash_sessions_user_opened", "user_id", "opened_at"),
        Index("ix_cash_sessions_status_opened", "status", "opened_at"),
        Index(
            "uq_cash_sessions_one_open_per_user",
            "user_id",
            unique=True,
            postgresql_where=text("status = 'OPEN'"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="OPEN", server_default="OPEN"
    )
    opening_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    opening_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    closing_cash_expected: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    closing_cash_counted: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    difference: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    closing_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    opened_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    user = relationship("User", foreign_keys=[user_id], lazy="joined")
    movements: Mapped[list["CashMovement"]] = relationship(
        back_populates="cash_session",
        order_by="CashMovement.created_at.desc(), CashMovement.id.desc()",
        lazy="selectin",
    )

    @property
    def user_full_name(self) -> str:
        return self.user.full_name if self.user else ""


class CashMovement(Base):
    __tablename__ = "cash_movements"
    __table_args__ = (
        CheckConstraint("movement_type IN ('IN', 'OUT')", name="ck_cash_movements_type"),
        CheckConstraint("source IN ('SALE', 'MANUAL')", name="ck_cash_movements_source"),
        CheckConstraint("amount > 0", name="ck_cash_movements_amount_positive"),
        CheckConstraint(
            "(source = 'SALE' AND movement_type = 'IN' AND sale_payment_id IS NOT NULL) OR "
            "(source = 'MANUAL' AND sale_payment_id IS NULL)",
            name="ck_cash_movements_source_consistency",
        ),
        Index("ix_cash_movements_session_created", "cash_session_id", "created_at"),
        Index("ix_cash_movements_registered_by", "registered_by"),
        Index(
            "uq_cash_movements_sale_payment",
            "sale_payment_id",
            unique=True,
            postgresql_where=text("sale_payment_id IS NOT NULL"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    cash_session_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("cash_sessions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    registered_by: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    sale_payment_id: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey("sale_payments.id", ondelete="RESTRICT"),
        nullable=True,
    )
    movement_type: Mapped[str] = mapped_column(String(10), nullable=False)
    source: Mapped[str] = mapped_column(String(20), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    cash_session: Mapped[CashSession] = relationship(back_populates="movements")
    registered_by_user = relationship("User", foreign_keys=[registered_by], lazy="joined")
    sale_payment = relationship("SalePayment", foreign_keys=[sale_payment_id], lazy="joined")

    @property
    def registered_by_name(self) -> str:
        return self.registered_by_user.full_name if self.registered_by_user else ""
