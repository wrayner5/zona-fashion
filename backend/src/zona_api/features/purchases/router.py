from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.purchases.schemas import (
    AccountPayableListResponse,
    AccountPayableRead,
    PurchaseConfirm,
    PurchaseCreate,
    PurchaseListResponse,
    PurchaseRead,
    SupplierPaymentCreate,
)
from zona_api.features.purchases.service import PurchaseService

router = APIRouter()
StaffUser = Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.CASHIER))]
AdminUser = Annotated[User, Depends(require_roles(UserRole.ADMIN))]


def _purchase_for_user(purchase, current_user: User):
    result = PurchaseRead.model_validate(purchase)
    if current_user.role != UserRole.ADMIN.value:
        # La compra se puede consultar, pero los importes de costo no se envían al cajero.
        payload = result.model_dump(mode="json")
        payload.pop("subtotal", None)
        payload.pop("total_amount", None)
        for item in payload["items"]:
            item.pop("unit_cost", None)
            item.pop("line_total", None)
        return JSONResponse(content=jsonable_encoder(payload))
    return result


def _purchase_list_for_user(data: dict, current_user: User):
    if current_user.role == UserRole.ADMIN.value:
        return data
    result = PurchaseListResponse.model_validate(data)
    payload = result.model_dump(mode="json")
    for purchase in payload["items"]:
        purchase.pop("subtotal", None)
        purchase.pop("total_amount", None)
        for item in purchase["items"]:
            item.pop("unit_cost", None)
            item.pop("line_total", None)
    return JSONResponse(content=jsonable_encoder(payload))


@router.get("", response_model=PurchaseListResponse)
def list_purchases(
    current_user: StaffUser,
    db: Session = Depends(get_db),
    search: str | None = Query(default=None, max_length=120),
    purchase_status: Literal["DRAFT", "CONFIRMED", "CANCELLED"] | None = Query(default=None, alias="status"),
    supplier_id: int | None = Query(default=None, gt=0),
    date_from: date | None = None,
    date_to: date | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=422, detail="La fecha inicial no puede ser posterior a la fecha final.")
    data = PurchaseService(db).list_purchases(
        search, purchase_status, supplier_id, date_from, date_to, offset, limit
    )
    return _purchase_list_for_user(data, current_user)


@router.post("", response_model=PurchaseRead, status_code=status.HTTP_201_CREATED)
def create_purchase_draft(
    payload: PurchaseCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return PurchaseService(db).create_draft(payload, current_admin)


@router.get("/accounts-payable", response_model=AccountPayableListResponse)
def list_accounts_payable(
    current_user: StaffUser,
    db: Session = Depends(get_db),
    payable_status: Literal["OPEN", "PARTIAL", "PAID"] | None = Query(default=None, alias="status"),
    supplier_id: int | None = Query(default=None, gt=0),
    overdue_only: bool = False,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
):
    return PurchaseService(db).list_payables(
        payable_status, supplier_id, overdue_only, offset, limit
    )


@router.post(
    "/accounts-payable/{payable_id}/payments",
    response_model=AccountPayableRead,
    status_code=status.HTTP_201_CREATED,
)
def register_supplier_payment(
    payable_id: int,
    payload: SupplierPaymentCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return PurchaseService(db).register_payment(payable_id, payload, current_admin)


@router.get("/{purchase_id}", response_model=PurchaseRead)
def get_purchase(
    purchase_id: int,
    current_user: StaffUser,
    db: Session = Depends(get_db),
):
    purchase = PurchaseService(db).get_purchase(purchase_id)
    return _purchase_for_user(purchase, current_user)


@router.post("/{purchase_id}/confirm", response_model=PurchaseRead)
def confirm_purchase(
    purchase_id: int,
    payload: PurchaseConfirm,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return PurchaseService(db).confirm_purchase(purchase_id, payload, current_admin)


@router.post("/{purchase_id}/cancel", response_model=PurchaseRead)
def cancel_purchase_draft(
    purchase_id: int,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return PurchaseService(db).cancel_draft(purchase_id)
