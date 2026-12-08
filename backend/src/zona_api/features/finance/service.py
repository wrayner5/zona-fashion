from datetime import date
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zona_api.features.auth.models import User
from zona_api.features.cash.models import CashMovement
from zona_api.features.cash.repository import CashRepository
from zona_api.features.finance.models import Expense
from zona_api.features.finance.repository import FinanceRepository
from zona_api.features.finance.schemas import ExpenseCreate
from zona_api.features.reports.service import ReportsService


class FinanceService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repository = FinanceRepository(db)
        self.cash = CashRepository(db)

    def overview(self, date_from: date, date_to: date) -> dict:
        return ReportsService(self.db).summary(date_from, date_to)

    def list_expenses(self, date_from: date, date_to: date, offset: int, limit: int) -> dict:
        if date_from > date_to:
            raise HTTPException(status_code=422, detail="La fecha inicial no puede ser posterior a la final.")
        rows, total = self.repository.list_expenses(date_from, date_to, offset, limit)
        return {"items": [self._read(row) for row in rows], "total": total, "offset": offset, "limit": limit}

    @staticmethod
    def _read(row: Expense) -> dict:
        return {"id": row.id, "category": row.category, "description": row.description, "amount": row.amount,
                "payment_method": row.payment_method, "expense_date": row.expense_date,
                "registered_by": row.registered_by, "registered_by_name": row.registered_by_name,
                "created_at": row.created_at}

    def create_expense(self, payload: ExpenseCreate, user: User) -> dict:
        cash_session = None
        if payload.payment_method == "CASH":
            cash_session = self.cash.get_open_session_for_update(user.id)
            if cash_session is None:
                raise HTTPException(status_code=409, detail="Debes abrir tu caja para registrar un gasto pagado en efectivo.")
            incoming, outgoing = self.cash.movement_totals(cash_session.id)
            balance = Decimal(cash_session.opening_amount) + incoming - outgoing
            if payload.amount > balance:
                raise HTTPException(status_code=409, detail=f"El efectivo disponible es insuficiente (${balance}).")
        try:
            expense = Expense(category=payload.category, description=payload.description,
                              amount=payload.amount, payment_method=payload.payment_method,
                              expense_date=payload.expense_date, registered_by=user.id)
            self.db.add(expense)
            self.db.flush()
            if cash_session is not None:
                self.db.add(CashMovement(cash_session_id=cash_session.id, registered_by=user.id,
                    movement_type="OUT", source="MANUAL", amount=payload.amount,
                    description=f"Gasto #{expense.id} · {payload.category}: {payload.description}"[:255]))
            self.db.commit()
            self.db.refresh(expense)
            return self._read(expense)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(status_code=409, detail="No se pudo registrar el gasto por una restricción de integridad.") from None
        except Exception:
            self.db.rollback()
            raise
