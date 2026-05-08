from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class ReminderBase(BaseModel):
    name: str
    date: str
    time: str
    dosage: Optional[str] = None
    intake: Optional[str] = None
    reminder: Optional[str] = None
    userEmail: Optional[EmailStr] = None


class Reminder(ReminderBase):
    id: int
    status: str = "pending"
    lastNotificationDate: Optional[str] = None
    createdAt: datetime
    updatedAt: datetime