import re
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


MovementType = Literal["ENTRY", "EXIT", "ADJUSTMENT"]
StockStatus = Literal["LOW", "OUT", "AVAILABLE"]


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    description: str | None = Field(default=None, max_length=255)

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        value = " ".join(value.strip().split())
        if len(value) < 2:
            raise ValueError("El nombre de la categorÃa debe tener al menos 2 caracteres.")
        return value

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    description: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_patch(self):
        if not self.model_fields_set:
            raise ValueError("Debes proporcionar al menos un campo para actualizar.")
        if "name" in self.model_fields_set and self.name is None:
            raise ValueError("El nombre no puede ser nulo.")
        if "is_active" in self.model_fields_set and self.is_active is None:
            raise ValueError("El estado no puede ser nulo.")
        return self

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str | None) -> str | None:
        return " ".join(value.strip().split()) if value is not None else None

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class CategoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
    is_active: bool
    created_at: datetime


class CategoryListResponse(BaseModel):
    items: list[CategoryRead]
    total: int


class ProductCreate(BaseModel):
    sku: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=140)
    description: str | None = None
    category_id: int = Field(gt=0)
    size: str | None = Field(default=None, max_length=30)
    color: str | None = Field(default=None, max_length=40)
    purchase_price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    sale_price: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    initial_stock: int = Field(default=0, ge=0, le=1_000_000)
    min_stock: int = Field(default=0, ge=0, le=1_000_000)

    @field_validator("sku")
    @classmethod
    def normalize_sku(cls, value: str) -> str:
        sku = value.strip().upper()
        if not re.fullmatch(r"[A-Z0-9._-]+", sku):
            raise ValueError("El SKU solo puede contener letras, nÃºmeros, puntos, guiones y guiones bajos.")
        return sku

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str) -> str:
        value = " ".join(value.strip().split())
        if len(value) < 2:
            raise ValueError("El nombre de la prenda debe tener al menos 2 caracteres.")
        return value

    @field_validator("size", "color")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class ProductUpdate(BaseModel):
    sku: str | None = Field(default=None, min_length=2, max_length=40)
    name: str | None = Field(default=None, min_length=2, max_length=140)
    description: str | None = None
    category_id: int | None = Field(default=None, gt=0)
    size: str | None = Field(default=None, max_length=30)
    color: str | None = Field(default=None, max_length=40)
    purchase_price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    sale_price: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    min_stock: int | None = Field(default=None, ge=0, le=1_000_000)

    @model_validator(mode="after")
    def validate_patch(self):
        if not self.model_fields_set:
            raise ValueError("Debes proporcionar al menos un campo para actualizar.")
        nullable_fields = {"description", "size", "color"}
        for field in self.model_fields_set:
            if field not in nullable_fields and getattr(self, field) is None:
                raise ValueError(f"El campo {field} no puede ser nulo.")
        return self

    @field_validator("sku")
    @classmethod
    def normalize_sku(cls, value: str | None) -> str | None:
        if value is None:
            return None
        sku = value.strip().upper()
        if not re.fullmatch(r"[A-Z0-9._-]+", sku):
            raise ValueError("El SKU contiene caracteres no permitidos.")
        return sku

    @field_validator("name")
    @classmethod
    def normalize_name(cls, value: str | None) -> str | None:
        return " ".join(value.strip().split()) if value is not None else None

    @field_validator("size", "color")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class ProductStatusUpdate(BaseModel):
    is_active: bool


class ProductRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    description: str | None
    category_id: int
    category_name: str
    last_supplier_name: str | None = None
    size: str | None
    color: str | None
    purchase_price: Decimal | None = None
    sale_price: Decimal
    stock: int
    min_stock: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class ProductListResponse(BaseModel):
    items: list[ProductRead]
    total: int
    offset: int
    limit: int


class InventoryMovementCreate(BaseModel):
    movement_type: MovementType
    quantity: int = Field(ne=0, ge=-1_000_000, le=1_000_000)
    reason: str = Field(min_length=3, max_length=255)

    @model_validator(mode="after")
    def validate_quantity_direction(self):
        if self.movement_type in ("ENTRY", "EXIT") and self.quantity <= 0:
            raise ValueError("Para entradas y salidas, la cantidad debe ser positiva.")
        if self.movement_type == "ADJUSTMENT" and self.quantity == 0:
            raise ValueError("El ajuste debe cambiar el stock en una cantidad distinta de cero.")
        return self

    @field_validator("reason")
    @classmethod
    def normalize_reason(cls, value: str) -> str:
        reason = " ".join(value.strip().split())
        if len(reason) < 3:
            raise ValueError("Explica brevemente el motivo del movimiento.")
        return reason


class InventoryMovementRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    product_sku: str
    product_name: str
    user_id: int
    user_full_name: str
    purchase_id: int | None
    movement_type: MovementType
    quantity: int
    stock_before: int
    stock_after: int
    reason: str
    created_at: datetime


class InventoryMovementListResponse(BaseModel):
    items: list[InventoryMovementRead]
    total: int
    offset: int
    limit: int
