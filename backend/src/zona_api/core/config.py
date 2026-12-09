from functools import lru_cache
from urllib.parse import urlparse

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

    # Ollama se mantiene local: el backend no enviará información comercial a Internet.
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen3.5:2b-q4_K_M"
    ollama_timeout_seconds: int = 120
    ollama_context_length: int = 2048

    @field_validator("secret_key")
    @classmethod
    def validate_secret_key(cls, value: SecretStr) -> SecretStr:
        secret = value.get_secret_value()
        if len(secret) < 32 or "REEMPLAZAR" in secret.upper() or "CHANGE_ME" in secret.upper():
            raise ValueError("SECRET_KEY debe ser un secreto aleatorio de al menos 32 caracteres.")
        return value

    @field_validator("ollama_base_url")
    @classmethod
    def validate_ollama_base_url(cls, value: str) -> str:
        parsed = urlparse(value)
        if parsed.scheme != "http" or parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
            raise ValueError("Ollama debe utilizar un servicio HTTP local en este computador.")
        if parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise ValueError("La dirección local de Ollama no admite credenciales ni parámetros.")
        return value.rstrip("/")

    @field_validator("ollama_timeout_seconds")
    @classmethod
    def validate_ollama_timeout(cls, value: int) -> int:
        if not 10 <= value <= 300:
            raise ValueError("OLLAMA_TIMEOUT_SECONDS debe estar entre 10 y 300.")
        return value

    @field_validator("ollama_context_length")
    @classmethod
    def validate_ollama_context(cls, value: int) -> int:
        if not 1024 <= value <= 8192:
            raise ValueError("OLLAMA_CONTEXT_LENGTH debe estar entre 1024 y 8192.")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
