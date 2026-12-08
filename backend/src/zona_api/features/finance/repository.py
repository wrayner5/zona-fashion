from datetime import date
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from zona_api.features.finance.models import Expense


class FinanceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_expenses(self, date_from: date, date_to: date, offset: int, limit: int) -> tuple[list[Expense], int]:
        filters = (Expense.expense_date >= date_from, Expense.expense_date <= date_to)
        total = self.db.scalar(select(func.count(Expense.id)).where(*filters)) or 0
        statement = (
            select(Expense).options(joinedload(Expense.registered_by_user)).where(*filters)
            .order_by(Expense.expense_date.desc(), Expense.id.desc()).offset(offset).limit(limit)
        )
        return list(self.db.scalars(statement).unique().all()), int(total)
