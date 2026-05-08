from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Literal


def _parse_date(s: str):
    return datetime.strptime(s, "%Y-%m-%d").date()


def iter_dates_in_range(start: str, end: str, periodicity: str):
    d = _parse_date(start)
    end_d = _parse_date(end)
    step = 1 if periodicity == "daily" else (2 if periodicity == "every_2_days" else 3)
    while d <= end_d:
        yield d.strftime("%Y-%m-%d")
        d += timedelta(days=step)


class ReminderRepository:
    def __init__(self) -> None:
        self._reminders: list[dict[str, Any]] = []
        self._next_id = 1

    def list_for_user(self, user_id: int) -> list[dict[str, Any]]:
        return [r for r in self._reminders if r["userId"] == user_id]

    def list_for_user_query(
        self,
        user_id: int,
        *,
        date_from: str | None,
        date_to: str | None,
        status: str | None,
        intake: str | None,
        q: str | None,
        sort_by: Literal["date", "createdAt", "updatedAt", "name", "status"],
        sort_order: Literal["asc", "desc"],
        page: int,
        page_size: int,
    ) -> tuple[list[dict[str, Any]], int]:
        rows = [r for r in self._reminders if r["userId"] == user_id]

        if date_from is not None:
            rows = [r for r in rows if r["date"] >= date_from]
        if date_to is not None:
            rows = [r for r in rows if r["date"] <= date_to]
        if status is not None:
            rows = [r for r in rows if r["status"] == status]
        if intake is not None and intake != "":
            rows = [r for r in rows if r["intake"] == intake]

        if q is not None and q.strip() != "":
            ql = q.strip().lower()
            rows = [
                r
                for r in rows
                if ql in r["name"].lower()
                or ql in (r.get("dosage") or "").lower()
                or ql in (r.get("reminder") or "").lower()
            ]

        reverse = sort_order == "desc"

        def key_date(r: dict[str, Any]):
            return (r["date"], r["time"])

        if sort_by == "date":
            rows.sort(key=key_date, reverse=reverse)
        elif sort_by == "createdAt":
            rows.sort(key=lambda r: r["createdAt"], reverse=reverse)
        elif sort_by == "updatedAt":
            rows.sort(key=lambda r: r["updatedAt"], reverse=reverse)
        elif sort_by == "name":
            rows.sort(key=lambda r: r["name"].lower(), reverse=reverse)
        elif sort_by == "status":
            rows.sort(key=lambda r: r["status"], reverse=reverse)

        total = len(rows)
        start = (page - 1) * page_size
        page_rows = rows[start : start + page_size]
        return page_rows, total

    def create_many(
        self,
        *,
        name: str,
        start: str,
        end: str,
        periodicity: str,
        time_val: str,
        dosage: str,
        intake: str,
        reminder: str,
        status: str,
        user_id: int,
        user_email: str,
    ) -> dict[str, Any]:
        now = datetime.utcnow().isoformat() + "Z"
        dates = list(iter_dates_in_range(start, end, periodicity))
        if not dates:
            dates = [start]
        first: dict[str, Any] | None = None
        for date in dates:
            row = {
                "id": self._next_id,
                "name": name,
                "date": date,
                "time": time_val,
                "dosage": dosage,
                "intake": intake,
                "reminder": reminder,
                "userEmail": user_email,
                "status": status,
                "createdAt": now,
                "updatedAt": now,
                "userId": user_id,
            }
            self._next_id += 1
            self._reminders.append(row)
            if first is None:
                first = row
        assert first is not None
        return first

    def find_owned(self, reminder_id: int, user_id: int) -> dict[str, Any] | None:
        return next(
            (r for r in self._reminders if r["id"] == reminder_id and r["userId"] == user_id),
            None,
        )

    def update_status(self, reminder: dict[str, Any], status: Literal["pending", "taken"]) -> None:
        reminder["status"] = status
        reminder["updatedAt"] = datetime.utcnow().isoformat() + "Z"

    def update_owned_fields(
        self,
        reminder_id: int,
        user_id: int,
        *,
        name: str | None,
        date: str | None,
        time: str | None,
        dosage: str | None,
        intake: str | None,
        reminder: str | None,
    ) -> dict[str, Any] | None:
        r = self.find_owned(reminder_id, user_id)
        if not r:
            return None
        if name is not None:
            r["name"] = name
        if date is not None:
            r["date"] = date
        if time is not None:
            r["time"] = time
        if dosage is not None:
            r["dosage"] = dosage
        if intake is not None:
            r["intake"] = intake
        if reminder is not None:
            r["reminder"] = reminder
        r["updatedAt"] = datetime.utcnow().isoformat() + "Z"
        return r

    def delete_owned(self, reminder_id: int, user_id: int) -> bool:
        idx = next(
            (
                i
                for i, r in enumerate(self._reminders)
                if r["id"] == reminder_id and r["userId"] == user_id
            ),
            None,
        )
        if idx is None:
            return False
        self._reminders.pop(idx)
        return True

    def delete_all_for_user(self, user_id: int) -> None:
        self._reminders = [r for r in self._reminders if r["userId"] != user_id]
