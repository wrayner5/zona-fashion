from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


PurchaseStatus = Literal["DRAFT", "CONFIRMED", "CANCELLED"]
PayableStatus = Literal["OPEN", "PARTIAL", "PAID"]
PaymentMethod = Literal["CASH", "BANK_TRANSFER", "NEQUI", "BANCOLOMBIA", "OTHER"]


class PurchaseItemCreate(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=1_000_000)
    unit_cost: Decimal = Field(ge=0, max_digits=12, decimal_places=2)


class PurchaseCreate(BaseModel):
    supplier_id: int = Field(gt=0)
    invoice_number: str | None = Field(default=None, max_length=60)
    purchase_date: date = Field(default_factory=date.today)
    notes: str | None = Field(default=None, max_length=4000)
    items: list[PurchaseItemCreate] = Field(min_length=1, max_length=500)

    @field_validator("invoice_number")
    @classmethod
    def normalize_invoice(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = " ".join(value.strip().split())
        return normalized or None

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @model_validator(mode="after")
    def validate_unique_products(self):
        product_ids = [item.product_id for item in self.items]
        if len(product_ids) != len(set(product_ids)):
            raise ValueError(
                "No repitas la misma variante en varias lÃneas; consolida su cantidad."
            )

        # purchases.total_amount es NUMERIC(12, 2): mÃ¡ximo 10 dÃgitos enteros.
        maximum_total = Decimal("9999999999.99")
        calculated_total = sum(
            (item.unit_cost * item.quantity for item in self.items),
            Decimal("0.00"),
        )
        if calculated_total > maximum_total:
            raise ValueError("El total de la compra supera el mÃ¡ximo permitido.")
        return self


class PurchaseConfirm(BaseModel):
    initial_payment: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    due_date: date | None = None
    payment_method: PaymentMethod | None = None
    payment_reference: str | None = Field(default=None, max_length=100)

    @field_validator("payment_reference")
    @classmethod
    def normalize_reference(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @model_validator(mode="after")
    def validate_payment_fields(self):
        if self.initial_payment > 0 and self.payment_method is None:
            raise ValueError("Selecciona el medio del pago inicial.")
        return self


class SupplierPaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    payment_method: PaymentMethod
    reference: str | None = Field(default=None, max_length=100)

    @field_validator("reference")
    @classmethod
    def normalize_reference(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class PurchaseItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    sku: str
    product_name: str
    size: str | None
    color: str | None
    quantity: int
    unit_cost: Decimal | None = None
    line_total: Decimal | None = None


class SupplierPaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    account_payable_id: int
    registered_by: int
    registered_by_name: str
    amount: Decimal
    payment_method: PaymentMethod
    reference: str | None
    paid_at: datetime


class AccountPayableRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    purchase_id: int
    supplier_id: int
    supplier_name: str
    invoice_number: str | None
    total_amount: Decimal
    paid_amount: Decimal
    balance: Decimal
    due_date: date | None
    status: PayableStatus
    is_overdue: bool
    created_at: datetime
    updated_at: datetime
    payments: list[SupplierPaymentRead] = Field(default_factory=list)


class PurchaseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_id: int
    supplier_name: str
    created_by: int
    created_by_name: str
    invoice_number: str | None
    purchase_date: date
    notes: str | None
    status: PurchaseStatus
    subtotal: Decimal | None = None
    total_amount: Decimal | None = None
    confirmed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    items: list[PurchaseItemRead] = Field(default_factory=list)
    account_payable: AccountPayableRead | None = None


class PurchaseListResponse(BaseModel):
    items: list[PurchaseRead]
    total: int
    offset: int
    limit: int


class AccountPayableListResponse(BaseModel):
    items: list[AccountPayableRead]
    total: int
    offset: int
    limit: int
