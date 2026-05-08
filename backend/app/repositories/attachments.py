from __future__ import annotations

from datetime import datetime
from typing import Any


class AttachmentRepository:
    """Метаданные вложений в памяти процесса."""

    def __init__(self) -> None:
        self._rows: list[dict[str, Any]] = []
        self._next_id = 1

    def peek_next_id(self) -> int:
        """ID следующей записи (до create), для стабильного object key до вставки."""
        return self._next_id

    def list_object_keys_for_reminder(self, reminder_id: int, user_id: int) -> list[str]:
        return [
            r["objectKey"]
            for r in self._rows
            if r["reminderId"] == reminder_id and r["userId"] == user_id
        ]

    def list_for_reminder(self, reminder_id: int, user_id: int) -> list[dict[str, Any]]:
        return [
            r
            for r in self._rows
            if r["reminderId"] == reminder_id and r["userId"] == user_id
        ]

    def find_owned(self, attachment_id: int, reminder_id: int, user_id: int) -> dict[str, Any] | None:
        return next(
            (
                r
                for r in self._rows
                if r["id"] == attachment_id
                and r["reminderId"] == reminder_id
                and r["userId"] == user_id
            ),
            None,
        )

    def create(
        self,
        *,
        reminder_id: int,
        user_id: int,
        object_key: str,
        filename: str,
        content_type: str,
        size: int,
    ) -> dict[str, Any]:
        now = datetime.utcnow().isoformat() + "Z"
        row = {
            "id": self._next_id,
            "reminderId": reminder_id,
            "userId": user_id,
            "objectKey": object_key,
            "filename": filename,
            "contentType": content_type,
            "size": size,
            "createdAt": now,
        }
        self._next_id += 1
        self._rows.append(row)
        return row

    def delete_owned(self, attachment_id: int, reminder_id: int, user_id: int) -> dict[str, Any] | None:
        idx = next(
            (
                i
                for i, r in enumerate(self._rows)
                if r["id"] == attachment_id
                and r["reminderId"] == reminder_id
                and r["userId"] == user_id
            ),
            None,
        )
        if idx is None:
            return None
        return self._rows.pop(idx)

    def delete_metadata_for_reminder(self, reminder_id: int, user_id: int) -> list[str]:
        """Удаляет все метаданные вложений напоминания; возвращает objectKey для чистки MinIO."""
        keys: list[str] = []
        keep: list[dict[str, Any]] = []
        for r in self._rows:
            if r["reminderId"] == reminder_id and r["userId"] == user_id:
                keys.append(r["objectKey"])
            else:
                keep.append(r)
        self._rows = keep
        return keys
