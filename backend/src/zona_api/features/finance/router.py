from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.finance.schemas import ExpenseCreate, ExpenseListResponse, ExpenseRead, FinanceOverview
from zona_api.features.finance.service import FinanceService

router = APIRouter()
AdminUser = Annotated[User, Depends(require_roles(UserRole.ADMIN))]


@router.get("/overview", response_model=FinanceOverview)
def overview(current_user: AdminUser, db: Session = Depends(get_db), date_from: date = Query(...), date_to: date = Query(...)) -> dict:
    return FinanceService(db).overview(date_from, date_to)


@router.get("/expenses", response_model=ExpenseListResponse)
def list_expenses(current_user: AdminUser, db: Session = Depends(get_db), date_from: date = Query(...), date_to: date = Query(...), offset: int = Query(default=0, ge=0), limit: int = Query(default=25, ge=1, le=100)) -> dict:
    return FinanceService(db).list_expenses(date_from, date_to, offset, limit)


@router.post("/expenses", response_model=ExpenseRead, status_code=status.HTTP_201_CREATED)
def create_expense(payload: ExpenseCreate, current_user: AdminUser, db: Session = Depends(get_db)) -> dict:
    return FinanceService(db).create_expense(payload, current_user)
