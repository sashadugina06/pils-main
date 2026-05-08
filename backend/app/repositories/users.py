from __future__ import annotations

import hashlib
from typing import Any


def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()


class UserRepository:
    def __init__(self) -> None:
        self._users: list[dict[str, Any]] = []

    def all(self) -> list[dict[str, Any]]:
        return list(self._users)

    def find_by_email(self, email: str) -> dict[str, Any] | None:
        return next((u for u in self._users if u["email"] == email), None)

    def find_by_id(self, user_id: int) -> dict[str, Any] | None:
        return next((u for u in self._users if u["id"] == user_id), None)

    def create(self, email: str, password: str, role: str) -> dict[str, Any]:
        user = {
            "id": len(self._users) + 1,
            "email": email,
            "passwordHash": hash_password(password),
            "role": role,
        }
        self._users.append(user)
        return user

    def remove(self, user: dict[str, Any]) -> None:
        self._users.remove(user)

    def set_password_hash(self, user: dict[str, Any], password_hash: str) -> None:
        user["passwordHash"] = password_hash
