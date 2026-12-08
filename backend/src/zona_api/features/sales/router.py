from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.sales.schemas import SaleCreate, SaleListResponse, SaleRead
from zona_api.features.sales.service import SaleService

router = APIRouter()
StaffUser = Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.CASHIER))]


def _sale_for_user(sale, current_user: User):
    result = SaleRead.model_validate(sale)
    if current_user.role != UserRole.ADMIN.value:
        payload = result.model_dump(mode="json")
        for item in payload["items"]:
            # No se entrega costo ni snapshot del mínimo al cajero, ni en historial ni comprobante.
            item.pop("minimum_price", None)
            item.pop("unit_cost", None)
        return JSONResponse(content=jsonable_encoder(payload))
    return result


def _sale_list_for_user(data: dict, current_user: User):
    if current_user.role == UserRole.ADMIN.value:
        return data
    result = SaleListResponse.model_validate(data)
    payload = result.model_dump(mode="json")
    for sale in payload["items"]:
        for item in sale["items"]:
            item.pop("minimum_price", None)
            item.pop("unit_cost", None)
    return JSONResponse(content=jsonable_encoder(payload))


@router.get("", response_model=SaleListResponse)
def list_sales(
    current_user: StaffUser,
    db: Session = Depends(get_db),
    search: str | None = Query(default=None, max_length=120),
    sale_status: Literal["COMPLETED", "VOIDED"] | None = Query(default=None, alias="status"),
    date_from: date | None = None,
    date_to: date | None = None,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=25, ge=1, le=100),
):
    data = SaleService(db).list_sales(search, sale_status, date_from, date_to, offset, limit)
    return _sale_list_for_user(data, current_user)


@router.post("", response_model=SaleRead, status_code=status.HTTP_201_CREATED)
def create_sale(
    payload: SaleCreate,
    current_user: StaffUser,
    db: Session = Depends(get_db),
):
    sale = SaleService(db).create_sale(payload, current_user)
    return _sale_for_user(sale, current_user)


@router.get("/{sale_id}", response_model=SaleRead)
def get_sale(
    sale_id: int,
    current_user: StaffUser,
    db: Session = Depends(get_db),
):
    sale = SaleService(db).get_sale(sale_id)
    return _sale_for_user(sale, current_user)
