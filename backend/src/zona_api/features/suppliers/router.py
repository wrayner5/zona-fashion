from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.suppliers.schemas import (
    SupplierCreate,
    SupplierListResponse,
    SupplierRead,
    SupplierStatusUpdate,
    SupplierUpdate,
)
from zona_api.features.suppliers.service import SupplierService


router = APIRouter()

CurrentUser = Annotated[
    User,
    Depends(require_roles(UserRole.ADMIN, UserRole.CASHIER)),
]
AdminUser = Annotated[User, Depends(require_roles(UserRole.ADMIN))]


@router.get("", response_model=SupplierListResponse)
def list_suppliers(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    search: str | None = Query(default=None, max_length=120),
    is_active: bool | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
) -> dict:
    return SupplierService(db).list_suppliers(search, is_active, offset, limit)


@router.get("/{supplier_id}", response_model=SupplierRead)
def get_supplier(
    supplier_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
):
    return SupplierService(db).get_supplier(supplier_id)


@router.post("", response_model=SupplierRead, status_code=status.HTTP_201_CREATED)
def create_supplier(
    payload: SupplierCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return SupplierService(db).create_supplier(payload)


@router.patch("/{supplier_id}", response_model=SupplierRead)
def update_supplier(
    supplier_id: int,
    payload: SupplierUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return SupplierService(db).update_supplier(supplier_id, payload)


@router.patch("/{supplier_id}/status", response_model=SupplierRead)
def update_supplier_status(
    supplier_id: int,
    payload: SupplierStatusUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return SupplierService(db).update_status(supplier_id, payload)
