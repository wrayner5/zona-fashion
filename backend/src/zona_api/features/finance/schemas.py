from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator

ExpensePaymentMethod = Literal["CASH", "BANK_TRANSFER", "NEQUI", "BANCOLOMBIA", "OTHER"]


class ExpenseCreate(BaseModel):
    category: str = Field(min_length=2, max_length=60)
    description: str = Field(min_length=3, max_length=1000)
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    payment_method: ExpensePaymentMethod
    expense_date: date

    @field_validator("category", "description")
    @classmethod
    def normalize_text(cls, value: str) -> str:
        return " ".join(value.split())


class ExpenseRead(BaseModel):
    id: int
    category: str
    description: str
    amount: Decimal
    payment_method: ExpensePaymentMethod
    expense_date: date
    registered_by: int
    registered_by_name: str
    created_at: datetime


class ExpenseListResponse(BaseModel):
    items: list[ExpenseRead]
    total: int
    offset: int
    limit: int


class FinanceOverview(BaseModel):
    date_from: date
    date_to: date
    sales_total: Decimal
    returns_total: Decimal
    net_revenue: Decimal
    cost_of_goods_sold: Decimal
    gross_profit: Decimal
    purchases_total: Decimal
    supplier_payments_total: Decimal
    expenses_total: Decimal
    net_profit: Decimal
    outstanding_payables: Decimal
    inventory_units: int
    inventory_cost_value: Decimal
