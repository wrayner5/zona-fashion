from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

RefundMethod = Literal["CASH", "NEQUI", "LLAVE", "BANCOLOMBIA", "ADDI", "SISTECREDITO", "DATAPHONE"]


class SaleReturnItemCreate(BaseModel):
    sale_item_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100_000)


class SaleReturnCreate(BaseModel):
    sale_id: int = Field(gt=0)
    reason: str = Field(min_length=3, max_length=1000)
    refund_method: RefundMethod
    restock: bool = True
    items: list[SaleReturnItemCreate] = Field(min_length=1, max_length=100)

    @field_validator("reason")
    @classmethod
    def normalize_reason(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def unique_lines(self):
        ids = [item.sale_item_id for item in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError("No repitas la misma línea de venta en una devolución.")
        return self


class SaleReturnItemRead(BaseModel):
    id: int
    sale_item_id: int
    product_id: int
    product_name: str
    sku: str
    quantity: int
    unit_refund: Decimal
    line_total: Decimal
    restocked: bool


class SaleReturnRead(BaseModel):
    id: int
    sale_id: int
    receipt_number: str
    registered_by_name: str
    reason: str
    refund_method: RefundMethod
    refund_total: Decimal
    created_at: datetime
    items: list[SaleReturnItemRead]


class ReturnSaleItemOption(BaseModel):
    sale_item_id: int
    product_id: int
    sku: str
    product_name: str
    size: str | None
    color: str | None
    sold_quantity: int
    returned_quantity: int
    available_quantity: int
    refund_unit_price: Decimal


class ReturnSaleOption(BaseModel):
    id: int
    receipt_number: str
    sold_at: datetime
    total_amount: Decimal
    items: list[ReturnSaleItemOption]


class SaleReturnListResponse(BaseModel):
    items: list[SaleReturnRead]
    total: int
    offset: int
    limit: int


class ReturnSaleListResponse(BaseModel):
    items: list[ReturnSaleOption]
    total: int
