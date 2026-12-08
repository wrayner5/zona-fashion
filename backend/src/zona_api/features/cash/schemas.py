from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

CashSessionStatus = Literal["OPEN", "CLOSED"]
CashMovementType = Literal["IN", "OUT"]
CashMovementSource = Literal["SALE", "MANUAL"]


class CashSessionOpen(BaseModel):
    opening_amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    opening_notes: str | None = Field(default=None, max_length=1000)

    @field_validator("opening_notes")
    @classmethod
    def normalize_opening_notes(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class CashManualMovementCreate(BaseModel):
    movement_type: CashMovementType
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    description: str = Field(min_length=3, max_length=255)

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str) -> str:
        normalized = " ".join(value.strip().split())
        if len(normalized) < 3:
            raise ValueError("Describe el motivo del movimiento de caja.")
        return normalized


class CashSessionClose(BaseModel):
    counted_cash: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    closing_notes: str | None = Field(default=None, max_length=2000)

    @field_validator("closing_notes")
    @classmethod
    def normalize_closing_notes(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None


class CashMovementRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    cash_session_id: int
    registered_by: int
    registered_by_name: str
    sale_payment_id: int | None
    movement_type: CashMovementType
    source: CashMovementSource
    amount: Decimal
    description: str
    created_at: datetime


class CashSessionSummaryRead(BaseModel):
    id: int
    user_id: int
    user_full_name: str
    status: CashSessionStatus
    opening_amount: Decimal
    opening_notes: str | None
    current_cash_balance: Decimal
    closing_cash_expected: Decimal | None
    closing_cash_counted: Decimal | None
    difference: Decimal | None
    closing_notes: str | None
    opened_at: datetime
    closed_at: datetime | None


class CashSessionDetailRead(CashSessionSummaryRead):
    movements: list[CashMovementRead] = Field(default_factory=list)


class CashSessionListResponse(BaseModel):
    items: list[CashSessionSummaryRead]
    total: int
    offset: int
    limit: int
