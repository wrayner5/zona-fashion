from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


PaymentMethod = Literal[
    "CASH",
    "NEQUI",
    "LLAVE",
    "BANCOLOMBIA",
    "ADDI",
    "SISTECREDITO",
    "DATAPHONE",
]
SaleStatus = Literal["COMPLETED", "VOIDED"]


class SaleItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100_000)
    # Precio unitario que el vendedor acuerda con el cliente, antes del descuento.
    # Si no se envía, se utiliza el precio mínimo configurado en Inventario.
    unit_price: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    # Descuento monetario aplicado a cada unidad, no al total de la línea.
    discount_per_unit: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)


class SalePaymentCreate(BaseModel):
    payment_method: PaymentMethod
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    received_amount: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    reference: str | None = Field(default=None, max_length=100)

    @field_validator("reference")
    @classmethod
    def normalize_reference(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class SaleCreate(BaseModel):
    items: list[SaleItemCreate] = Field(min_length=1, max_length=200)
    payments: list[SalePaymentCreate] = Field(min_length=1, max_length=10)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @model_validator(mode="after")
    def validate_unique_products(self):
        product_ids = [item.product_id for item in self.items]
        if len(product_ids) != len(set(product_ids)):
            raise ValueError(
                "No repitas la misma variante en varias líneas; consolida su cantidad."
            )
        has_discount = any(item.discount_per_unit > 0 for item in self.items)
        uses_non_cash = any(payment.payment_method != "CASH" for payment in self.payments)
        if has_discount and uses_non_cash:
            raise ValueError("Los descuentos solo se permiten cuando toda la venta se paga en efectivo.")
        return self


class SaleItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    sku: str
    product_name: str
    size: str | None
    color: str | None
    quantity: int
    unit_price: Decimal
    minimum_price: Decimal | None = None
    discount_per_unit: Decimal
    net_unit_price: Decimal
    unit_cost: Decimal | None = None
    line_total: Decimal


class SalePaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    registered_by: int
    registered_by_name: str
    payment_method: PaymentMethod
    amount: Decimal
    received_amount: Decimal
    change_amount: Decimal
    reference: str | None
    paid_at: datetime


class SaleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    receipt_number: str
    sold_by: int
    sold_by_name: str
    status: SaleStatus
    subtotal: Decimal
    discount_total: Decimal
    total_amount: Decimal
    change_amount: Decimal
    notes: str | None
    sold_at: datetime
    created_at: datetime
    items: list[SaleItemRead] = Field(default_factory=list)
    payments: list[SalePaymentRead] = Field(default_factory=list)


class SaleListResponse(BaseModel):
    items: list[SaleRead]
    total: int
    offset: int
    limit: int
