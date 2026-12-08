import re
from typing import Literal

from pydantic import (
    BaseModel,
    Field,
    field_validator,
    model_validator,
)

from zona_api.features.auth.schemas import UserRead


UserRoleValue = Literal["ADMIN", "CASHIER"]


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    role: UserRoleValue = "CASHIER"

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str) -> str:
        username = value.strip().lower()

        if not re.fullmatch(r"[a-z0-9._-]+", username):
            raise ValueError(
                "El usuario solo puede contener letras, números, puntos, guiones y guiones bajos."
            )

        return username

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        full_name = " ".join(value.strip().split())

        if len(full_name) < 2:
            raise ValueError("El nombre completo es obligatorio.")

        return full_name


class UserUpdate(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=50)
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: UserRoleValue | None = None

    @model_validator(mode="after")
    def validate_update(self):
        if not self.model_fields_set:
            raise ValueError("Debes proporcionar al menos un campo para actualizar.")

        for field in ("username", "full_name", "role"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"El campo {field} no puede ser nulo.")

        return self

    @field_validator("username")
    @classmethod
    def normalize_username(cls, value: str | None) -> str | None:
        if value is None:
            return value

        username = value.strip().lower()

        if not re.fullmatch(r"[a-z0-9._-]+", username):
            raise ValueError(
                "El usuario solo puede contener letras, números, puntos, guiones y guiones bajos."
            )

        return username

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return value

        full_name = " ".join(value.strip().split())

        if len(full_name) < 2:
            raise ValueError("El nombre completo es obligatorio.")

        return full_name


class UserPasswordUpdate(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)


class UserStatusUpdate(BaseModel):
    is_active: bool


class UserListResponse(BaseModel):
    items: list[UserRead]
    total: int
    offset: int
    limit: int