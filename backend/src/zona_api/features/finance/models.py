from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import BigInteger, CheckConstraint, Date, DateTime, ForeignKey, Identity, Index, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from zona_api.db.base import Base


class Expense(Base):
    __tablename__ = "expenses"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_expenses_amount_positive"),
        CheckConstraint("payment_method IN ('CASH', 'BANK_TRANSFER', 'NEQUI', 'BANCOLOMBIA', 'OTHER')", name="ck_expenses_payment_method"),
        Index("ix_expenses_expense_date", "expense_date"),
        Index("ix_expenses_category_date", "category", "expense_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(24), nullable=False)
    expense_date: Mapped[date] = mapped_column(Date, nullable=False)
    registered_by: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

    registered_by_user = relationship("User", foreign_keys=[registered_by], lazy="joined")

    @property
    def registered_by_name(self) -> str:
        return self.registered_by_user.full_name if self.registered_by_user else ""
