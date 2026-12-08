from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from zona_api.db.session import get_db
from zona_api.features.auth.dependencies import get_current_user, require_roles
from zona_api.features.auth.models import User, UserRole
from zona_api.features.inventory.schemas import (
    CategoryCreate,
    CategoryListResponse,
    CategoryRead,
    CategoryUpdate,
    InventoryMovementCreate,
    InventoryMovementListResponse,
    InventoryMovementRead,
    ProductCreate,
    ProductListResponse,
    ProductRead,
    ProductStatusUpdate,
    ProductUpdate,
)
from zona_api.features.inventory.service import InventoryService


router = APIRouter()
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_roles(UserRole.ADMIN))]


def _product_without_purchase_price(product: ProductRead) -> dict:
    payload = product.model_dump(mode="json")
    payload.pop("purchase_price", None)
    return payload



@router.get("/categories", response_model=CategoryListResponse)
def list_categories(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    include_inactive: bool = False,
) -> dict:
    if include_inactive and current_user.role != UserRole.ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permisos para ver categorÃas inactivas.",
        )
    return InventoryService(db).list_categories(include_inactive)


@router.post("/categories", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return InventoryService(db).create_category(payload)


@router.patch("/categories/{category_id}", response_model=CategoryRead)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return InventoryService(db).update_category(category_id, payload)


@router.get("/products", response_model=ProductListResponse)
def list_products(
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    search: str | None = Query(default=None, max_length=140),
    category_id: int | None = Query(default=None, gt=0),
    stock_status: Literal["LOW", "OUT", "AVAILABLE"] | None = None,
    is_active: bool | None = True,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=25, ge=1, le=100),
) -> dict:
    result = InventoryService(db).list_products(
        search, category_id, stock_status, is_active, offset, limit
    )
    if current_user.role != UserRole.ADMIN.value:
        safe_items = [
            _product_without_purchase_price(ProductRead.model_validate(product))
            for product in result["items"]
        ]
        return JSONResponse(content=jsonable_encoder({**result, "items": safe_items}))
    return result


@router.get("/products/{product_id}", response_model=ProductRead)
def get_product(
    product_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
):
    product = InventoryService(db).get_product(product_id)
    if current_user.role != UserRole.ADMIN.value:
        return JSONResponse(
            content=jsonable_encoder(
                _product_without_purchase_price(ProductRead.model_validate(product))
            )
        )
    return product


@router.post(
    "/products",
    response_model=ProductRead,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    payload: ProductCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return InventoryService(db).create_product(payload, current_admin)


@router.patch("/products/{product_id}", response_model=ProductRead)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return InventoryService(db).update_product(product_id, payload)


@router.patch("/products/{product_id}/status", response_model=ProductRead)
def update_product_status(
    product_id: int,
    payload: ProductStatusUpdate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return InventoryService(db).update_product_status(product_id, payload)


@router.get(
    "/products/{product_id}/movements",
    response_model=InventoryMovementListResponse,
)
def list_product_movements(
    product_id: int,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=25, ge=1, le=100),
) -> dict:
    return InventoryService(db).list_movements(product_id, offset, limit)


@router.post(
    "/products/{product_id}/movements",
    response_model=InventoryMovementRead,
    status_code=status.HTTP_201_CREATED,
)
def create_product_movement(
    product_id: int,
    payload: InventoryMovementCreate,
    current_admin: AdminUser,
    db: Session = Depends(get_db),
):
    return InventoryService(db).create_movement(product_id, payload, current_admin)
