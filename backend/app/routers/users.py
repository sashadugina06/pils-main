from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from ..api_schemas import PasswordChangeBody, RoleUpdateBody, UserPublic
from ..deps import (
    get_auth_service,
    get_current_user,
    get_reminder_repo,
    get_user_repo,
    require_permission,
)
from ..repositories.reminders import ReminderRepository
from ..repositories.users import UserRepository, hash_password
from ..services.auth_service import AuthService

router = APIRouter(tags=["users"])


@router.get("/me", response_model=UserPublic)
def me(
    current_user: Annotated[dict, Depends(get_current_user)],
    users: UserRepository = Depends(get_user_repo),
):
    u = users.find_by_id(current_user["id"])
    if not u:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден",
        )
    return UserPublic(id=u["id"], email=u["email"], role=u["role"])


@router.get("/users", response_model=list[UserPublic])
def list_users(
    _: Annotated[dict, Depends(require_permission("users:read"))],
    users: UserRepository = Depends(get_user_repo),
):
    return [UserPublic(id=u["id"], email=u["email"], role=u["role"]) for u in users.all()]


@router.patch("/users/{user_id}/role", response_model=UserPublic)
def set_user_role(
    user_id: int,
    body: RoleUpdateBody,
    current_user: Annotated[dict, Depends(require_permission("users:manage_roles"))],
    users: UserRepository = Depends(get_user_repo),
):
    if user_id == 1 and current_user["id"] != 1:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только супер-админ (ID 1) может менять роль пользователя с ID 1",
        )
    target = users.find_by_id(user_id)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден",
        )
    target["role"] = body.role
    return UserPublic(id=target["id"], email=target["email"], role=target["role"])


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    current_user: Annotated[dict, Depends(require_permission("users:delete"))],
    users: UserRepository = Depends(get_user_repo),
    reminders: ReminderRepository = Depends(get_reminder_repo),
    auth: AuthService = Depends(get_auth_service),
):
    if user_id == current_user["id"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Нельзя удалить свой аккаунт через эту форму")
    target = users.find_by_id(user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден")
    if target["role"] == "admin":
        if current_user["id"] != 1:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Удалять админов может только супер-админ (ID 1)",
            )
    reminders.delete_all_for_user(user_id)
    auth.revoke_all_sessions(user_id)
    users.remove(target)
    return None


@router.post("/me/password")
def change_password(
    body: PasswordChangeBody,
    current_user: Annotated[dict, Depends(get_current_user)],
    users: UserRepository = Depends(get_user_repo),
):
    u = users.find_by_id(current_user["id"])
    if not u or u["passwordHash"] != hash_password(body.currentPassword):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неверный текущий пароль")
    users.set_password_hash(u, hash_password(body.newPassword))
    return {"ok": True}
