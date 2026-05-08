from __future__ import annotations

import logging
import os
from pathlib import Path

from dotenv import load_dotenv

# Загрузить .env до импорта settings (os.environ для сторонних библиотек)
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import ENV_FILE, settings
from .repositories import AttachmentRepository, ReminderRepository, RefreshTokenRepository, UserRepository
from .routers import auth, drug_info, reminders, seo, users
from .services.auth_service import AuthService
from .services.minio_service import MinioService

logger = logging.getLogger(__name__)


def create_app() -> FastAPI:
    app = FastAPI(title="Meds Reminder API", version="1.0.0")

    app.state.user_repo = UserRepository()
    app.state.reminder_repo = ReminderRepository()
    app.state.refresh_repo = RefreshTokenRepository(settings.refresh_token_expire_days)
    app.state.auth_service = AuthService(
        settings,
        app.state.user_repo,
        app.state.refresh_repo,
    )
    app.state.attachment_repo = AttachmentRepository()

    logger.info(
        "MinIO: старт проверки (endpoint=%s bucket=%s env_file=%s)",
        settings.minio_endpoint,
        settings.minio_bucket,
        ENV_FILE,
    )

    app.state.minio_service = MinioService(settings)

    try:
        app.state.minio_service.ensure_bucket()
        logger.info(
            "MinIO: ensure_bucket() успешно (bucket=%s endpoint=%s)",
            settings.minio_bucket,
            settings.minio_endpoint,
        )
    except Exception:
        logger.exception(
            "MinIO: ensure_bucket() не удалось (bucket=%s endpoint=%s)",
            settings.minio_bucket,
            settings.minio_endpoint,
        )

    _default_cors = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]
    _extra_cors = os.getenv("CORS_ORIGINS", "").strip()
    allow_origins: list[str] = list(_default_cors)
    if _extra_cors:
        for origin in (o.strip() for o in _extra_cors.split(",")):
            if origin and origin not in allow_origins:
                allow_origins.append(origin)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(seo.router_public)
    app.include_router(seo.router_seo_api)

    app.include_router(auth.router, prefix="/api")
    app.include_router(users.router, prefix="/api")
    app.include_router(reminders.router, prefix="/api")
    app.include_router(drug_info.router, prefix="/api")
    return app
