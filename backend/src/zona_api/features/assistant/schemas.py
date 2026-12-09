from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class AssistantMessage(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)

    @model_validator(mode="after")
    def validate_content(self):
        if not self.content.strip():
            raise ValueError("El mensaje no puede estar vacío.")

        limit = 800 if self.role == "user" else 6000
        if len(self.content) > limit:
            raise ValueError(
                f"El mensaje de este tipo no puede superar {limit} caracteres."
            )
        return self


class AssistantChatRequest(BaseModel):
    messages: list[AssistantMessage] = Field(min_length=1, max_length=4)

    @model_validator(mode="after")
    def validate_last_message(self):
        if self.messages[-1].role != "user":
            raise ValueError("El último mensaje debe ser una pregunta del usuario.")
        return self


class AssistantInventoryItem(BaseModel):
    name: str
    sku: str
    size: str | None = None
    color: str | None = None
    stock: int
    min_stock: int
    status: Literal["NORMAL", "STOCK_BAJO", "AGOTADO"]


class AssistantInventorySnapshot(BaseModel):
    active_products: int
    total_units: int
    normal_stock: int
    low_stock: int
    out_of_stock: int
    items: list[AssistantInventoryItem]


class AssistantSalesProduct(BaseModel):
    name: str
    units: int
    total: str


class AssistantSalesPeriod(BaseModel):
    sales_count: int
    total: str
    products: list[AssistantSalesProduct]


class AssistantSalesSnapshot(BaseModel):
    date_today: str
    month_label: str
    month_start: str
    month_end: str
    today: AssistantSalesPeriod
    month: AssistantSalesPeriod

class AssistantChatResponse(BaseModel):
    reply: str
    model: str
    data_timestamp: str
    sales: AssistantSalesSnapshot | None = None
    purchases: dict | None = None
    inventory: AssistantInventorySnapshot | None = None
    suppliers: dict | None = None
