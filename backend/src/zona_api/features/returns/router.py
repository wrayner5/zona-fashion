from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.returns.schemas import ReturnSaleListResponse, SaleReturnCreate, SaleReturnListResponse, SaleReturnRead
from zona_api.features.returns.service import ReturnsService

router = APIRouter()
StaffUser = Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.CASHIER))]


@router.get("/eligible-sales", response_model=ReturnSaleListResponse)
def eligible_sales(current_user: StaffUser, search: str | None = Query(default=None, max_length=120), db: Session = Depends(get_db)) -> dict:
    return ReturnsService(db).eligible_sales(search)


@router.get("", response_model=SaleReturnListResponse)
def list_returns(current_user: StaffUser, db: Session = Depends(get_db), offset: int = Query(default=0, ge=0), limit: int = Query(default=20, ge=1, le=100)) -> dict:
    return ReturnsService(db).list(offset, limit)


@router.post("", response_model=SaleReturnRead, status_code=status.HTTP_201_CREATED)
def create_return(payload: SaleReturnCreate, current_user: StaffUser, db: Session = Depends(get_db)) -> dict:
    return ReturnsService(db).create(payload, current_user)
