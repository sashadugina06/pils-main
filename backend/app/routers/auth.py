from __future__ import annotations

from fastapi import APIRouter, Body, Depends

from ..api_schemas import LoginBody, LogoutBody, RefreshBody, RegisterBody, TokenResponse, UserPublic
from ..deps import get_auth_service
from ..services.auth_service import AuthService

router = APIRouter(tags=["auth"])


@router.post("/register", response_model=TokenResponse)
def register(body: RegisterBody, auth: AuthService = Depends(get_auth_service)):
    user, access, refresh = auth.register(body.email, body.password)
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        token=access,
        user=UserPublic(id=user["id"], email=user["email"], role=user["role"]),
    )


@router.post("/login", response_model=TokenResponse)
def login(body: LoginBody, auth: AuthService = Depends(get_auth_service)):
    user, access, refresh = auth.login(body.email, body.password)
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        token=access,
        user=UserPublic(id=user["id"], email=user["email"], role=user["role"]),
    )


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh_tokens(body: RefreshBody, auth: AuthService = Depends(get_auth_service)):
    access, new_refresh, u = auth.refresh_session(body.refresh_token)
    return TokenResponse(
        access_token=access,
        refresh_token=new_refresh,
        token=access,
        user=UserPublic(id=u["id"], email=u["email"], role=u["role"]),
    )


@router.post("/auth/logout", status_code=204)
def logout(
    auth: AuthService = Depends(get_auth_service),
    body: LogoutBody | None = Body(default=None),
):
    """Отзыв refresh-сессии; в теле можно передать refreshToken."""
    auth.logout(body.refresh_token if body else None)
    return None
