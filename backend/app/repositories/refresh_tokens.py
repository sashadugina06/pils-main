from __future__ import annotations

import hashlib
from datetime import datetime, timedelta
import secrets
import uuid
from typing import Any


def _hash_token(token_plain: str) -> str:
    return hashlib.sha256(token_plain.encode()).hexdigest()


class RefreshTokenRepository:
    """Хранит только хеши refresh-токенов; ротация — удаление старого хеша и запись нового."""

    def __init__(self, refresh_token_expire_days: int = 7) -> None:
        self._by_hash: dict[str, dict[str, Any]] = {}
        self._expire_days = refresh_token_expire_days

    def issue(self, user_id: int, family_id: str | None = None) -> tuple[str, str]:
        """Возвращает (plain_token, family_id)."""
        plain = secrets.token_urlsafe(48)
        h = _hash_token(plain)
        if family_id is None:
            family_id = str(uuid.uuid4())
        expires_at = datetime.utcnow() + timedelta(days=self._expire_days)
        self._by_hash[h] = {
            "user_id": user_id,
            "family_id": family_id,
            "expires_at": expires_at,
        }
        return plain, family_id

    def validate_and_rotate(self, old_plain: str) -> tuple[str, int, str] | None:
        """
        Проверяет refresh, отзывает старый хеш, выдаёт новый plain и family_id.
        Возвращает (new_plain, user_id, family_id) или None.
        """
        old_h = _hash_token(old_plain)
        row = self._by_hash.pop(old_h, None)
        if not row:
            return None

        expires_at: datetime = row.get("expires_at")
        if expires_at and expires_at < datetime.utcnow():
            # Просроченный refresh считаем отозванным (и не выдаём новый access).
            return None

        user_id = row["user_id"]
        family_id = row["family_id"]
        new_plain, _ = self.issue(user_id, family_id)
        return new_plain, user_id, family_id

    def revoke(self, token_plain: str) -> None:
        self._by_hash.pop(_hash_token(token_plain), None)

    def revoke_all_for_user(self, user_id: int) -> None:
        self._by_hash = {k: v for k, v in self._by_hash.items() if v["user_id"] != user_id}
