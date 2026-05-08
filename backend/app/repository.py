from typing import List
from datetime import datetime
from .schemas import Reminder, ReminderBase


class ReminderRepository:
    def __init__(self):
        self._data: List[Reminder] = []
        self._next_id = 1

    def all(self):
        return self._data

    def create(self, data: ReminderBase):
        reminder = Reminder(
            id=self._next_id,
            createdAt=datetime.utcnow(),
            updatedAt=datetime.utcnow(),
            **data.dict(),
        )
        self._next_id += 1
        self._data.append(reminder)
        return reminder

    def delete(self, reminder_id: int):
        self._data = [r for r in self._data if r.id != reminder_id]

    def update_status(self, reminder_id: int, status: str):
        for r in self._data:
            if r.id == reminder_id:
                r.status = status
                r.updatedAt = datetime.utcnow()
                return r
        return None