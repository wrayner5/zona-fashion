from functools import lru_cache
from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "Zona Fashion API"
    api_v1_prefix: str = "/api/v1"
    database_url: str
    secret_key: SecretStr
    access_token_expire_minutes: int = 480
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "null",
    ]

    @field_validator("secret_key")
    @classmethod
    def validate_secret_key(cls, value: SecretStr) -> SecretStr:
        secret = value.get_secret_value()
        if len(secret) < 32 or "REEMPLAZAR" in secret.upper() or "CHANGE_ME" in secret.upper():
            raise ValueError("SECRET_KEY debe ser un secreto aleatorio de al menos 32 caracteres.")
        return value


@lru_cache

def get_settings() -> Settings:
    return Settings()
