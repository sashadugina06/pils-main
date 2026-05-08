from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .repositories.attachments import AttachmentRepository
from .repositories.reminders import ReminderRepository
from .repositories.users import UserRepository
from .services.auth_service import AuthService
from .services.minio_service import MinioService

security = HTTPBearer(auto_error=False)


def get_user_repo(request: Request) -> UserRepository:
    return request.app.state.user_repo


def get_reminder_repo(request: Request) -> ReminderRepository:
    return request.app.state.reminder_repo


def get_attachment_repo(request: Request) -> AttachmentRepository:
    return request.app.state.attachment_repo


def get_minio_service(request: Request) -> MinioService:
    return request.app.state.minio_service


ROLES_PERMISSIONS: dict[str, list[str]] = {
    "user": [
        "reminders:read_own",
        "reminders:create",
        "reminders:update_own",
        "reminders:delete_own",
    ],
    "admin": [
        "reminders:read_own",
        "reminders:create",
        "reminders:update_own",
        "reminders:delete_own",
        "users:read",
        "users:manage_roles",
        "users:delete",
    ],
}


def get_auth_service(request: Request) -> AuthService:
    return request.app.state.auth_service


def has_permission(role: str, permission: str) -> bool:
    perms = ROLES_PERMISSIONS.get(role, [])
    return permission in perms


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    auth: AuthService = Depends(get_auth_service),
) -> dict:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Токен не найден",
        )
    user = auth.decode_access_token(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный или просроченный токен",
        )
    return user


def require_permission(permission: str):
    def dependency(current_user: Annotated[dict, Depends(get_current_user)]) -> dict:
        role = current_user.get("role", "user")
        if not has_permission(role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Недостаточно прав для выполнения действия",
            )
        return current_user

    return dependency
