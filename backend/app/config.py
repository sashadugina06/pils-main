import logging
import re
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_log = logging.getLogger(__name__)

# Каталог backend/ — не зависит от текущей рабочей директории при запуске uvicorn
BACKEND_ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    jwt_secret: str = Field(default="very_secret_key_change_me", validation_alias="JWT_SECRET")
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # MinIO / S3 (ЛР3, вложения)
    minio_endpoint: str = Field(default="http://127.0.0.1:9000", validation_alias="MINIO_ENDPOINT")
    minio_access_key: str = Field(default="minioadmin", validation_alias="MINIO_ACCESS_KEY")
    minio_secret_key: str = Field(default="minioadmin", validation_alias="MINIO_SECRET_KEY")
    minio_bucket: str = Field(default="pils-lab3", validation_alias="MINIO_BUCKET")
    max_attachment_bytes: int = Field(default=5 * 1024 * 1024, validation_alias="MAX_ATTACHMENT_BYTES")
    presigned_download_expires_seconds: int = Field(default=3600, validation_alias="PRESIGNED_DOWNLOAD_EXPIRES_SECONDS")

    # openFDA Drug Label API (ЛР4, опциональный ключ)
    openfda_api_key: str | None = Field(default=None, validation_alias="OPENFDA_API_KEY")
    openfda_timeout_seconds: float = Field(default=8.0, validation_alias="OPENFDA_TIMEOUT_SECONDS")

    @field_validator("minio_endpoint", mode="before")
    @classmethod
    def normalize_minio_endpoint(cls, v: object) -> str:
        """Стабильный URL для S3 API MinIO (не Console)."""
        if v is None or (isinstance(v, str) and not str(v).strip()):
            return "http://127.0.0.1:9000"
        if not isinstance(v, str):
            return str(v)
        s = v.strip().rstrip("/")
        if not s.startswith("http://") and not s.startswith("https://"):
            s = f"http://{s}"
        if re.search(r":9001\b", s):
            _log.warning(
                "MINIO_ENDPOINT указывает на порт 9001 (часто это MinIO Console). "
                "S3 API обычно на :9000 — подставляем 9000. Задайте в .env: MINIO_ENDPOINT=http://127.0.0.1:9000"
            )
            s = re.sub(r":9001\b", ":9000", s)
        s = s.replace("://localhost", "://127.0.0.1")
        return s


settings = Settings()
