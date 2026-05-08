from __future__ import annotations

from datetime import datetime, timedelta
from datetime import timezone

from fastapi import HTTPException, status
from jose import JWTError, jwt

from ..config import Settings
from ..repositories.refresh_tokens import RefreshTokenRepository
from ..repositories.users import UserRepository, hash_password


class AuthService:
    def __init__(
        self,
        settings: Settings,
        users: UserRepository,
        refresh_tokens: RefreshTokenRepository,
    ) -> None:
        self._settings = settings
        self._users = users
        self._refresh = refresh_tokens

    def create_access_token(self, user: dict) -> str:
        expire = datetime.utcnow() + timedelta(minutes=self._settings.access_token_expire_minutes)
        payload = {
            "sub": str(user["id"]),
            "email": user["email"],
            "role": user.get("role", "user"),
            "typ": "access",
            # datetime.utcnow() возвращает naive-datetime; `.timestamp()` интерпретирует naive как local time.
            # Чтобы exp был корректным для UTC и не приводил к "уже просроченному" токену,
            # явно привязываем timezone=UTC.
            "exp": int(expire.replace(tzinfo=timezone.utc).timestamp()),
        }
        return jwt.encode(payload, self._settings.jwt_secret, algorithm=self._settings.jwt_algorithm)

    def decode_access_token(self, token: str) -> dict | None:
        try:
            payload = jwt.decode(
                token,
                self._settings.jwt_secret,
                algorithms=[self._settings.jwt_algorithm],
            )
            if payload.get("typ") != "access":
                return None
            return {
                "id": int(payload["sub"]),
                "email": payload["email"],
                "role": payload.get("role", "user"),
            }
        except (JWTError, KeyError, ValueError, TypeError):
            return None

    def issue_token_pair(self, user: dict) -> tuple[str, str]:
        access = self.create_access_token(user)
        refresh_plain, _ = self._refresh.issue(user["id"])
        return access, refresh_plain

    def register(self, email: str, password: str) -> tuple[dict, str, str]:
        if self._users.find_by_email(email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Пользователь с таким email уже существует",
            )
        role = "admin" if len(self._users.all()) == 0 else "user"
        user = self._users.create(email, password, role)
        access, refresh = self.issue_token_pair(user)
        return user, access, refresh

    def login(self, email: str, password: str) -> tuple[dict, str, str]:
        user = self._users.find_by_email(email)
        if not user or user["passwordHash"] != hash_password(password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Неверный email или пароль",
            )
        access, refresh = self.issue_token_pair(user)
        return user, access, refresh

    def refresh_session(self, refresh_token: str) -> tuple[str, str, dict]:
        rotated = self._refresh.validate_and_rotate(refresh_token)
        if not rotated:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Недействительный или отозванный refresh token",
            )
        new_refresh, user_id, _family_id = rotated
        user = self._users.find_by_id(user_id)
        if not user:
            self._refresh.revoke(new_refresh)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Пользователь не найден",
            )
        access = self.create_access_token(user)
        return access, new_refresh, user

    def logout(self, refresh_token: str | None) -> None:
        if refresh_token:
            self._refresh.revoke(refresh_token)

    def revoke_all_sessions(self, user_id: int) -> None:
        self._refresh.revoke_all_for_user(user_id)
