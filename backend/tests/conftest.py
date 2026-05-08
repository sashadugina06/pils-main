"""
Общие fixtures для изоляции тестов: каждый тест получает новое FastAPI-приложение
с «чистыми» in-memory репозиториями (create_app создаёт новые экземпляры).

MinIO не требуется: ensure_bucket и delete_object_safe заменены no-op через monkeypatch.
"""

from __future__ import annotations

import uuid
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

from app.application import create_app


@pytest.fixture
def app(monkeypatch: pytest.MonkeyPatch):
    """Новое приложение на каждый тест."""
    monkeypatch.setattr(
        "app.services.minio_service.MinioService.ensure_bucket",
        lambda self: None,
    )
    monkeypatch.setattr(
        "app.services.minio_service.MinioService.delete_object_safe",
        lambda self, key: None,
    )
    return create_app()


@pytest.fixture
def client(app) -> Generator[TestClient, None, None]:
    with TestClient(app) as c:
        yield c


def register_user(client: TestClient, password: str = "SecretPass123") -> dict:
    """Регистрирует пользователя с уникальным email; возвращает JSON ответа TokenResponse."""
    email = f"{uuid.uuid4().hex[:12]}@example.com"
    r = client.post("/api/register", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    data = r.json()
    data["_email"] = email
    data["_password"] = password
    return data


@pytest.fixture
def registered_user(client: TestClient) -> dict:
    """Один зарегистрированный пользователь (обычно первый в приложении — admin)."""
    return register_user(client)


@pytest.fixture
def access_token(registered_user: dict) -> str:
    return registered_user["accessToken"]


@pytest.fixture
def auth_headers(access_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {access_token}"}


@pytest.fixture
def regular_user_tokens(client: TestClient, registered_user: dict) -> dict:
    """
    Первый register — admin. Второй — обычный user (для RBAC).
    """
    _ = registered_user
    return register_user(client, password="UserPass456")

