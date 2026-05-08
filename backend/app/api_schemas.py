from __future__ import annotations

import math
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class LoginBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class UserPublic(BaseModel):
    id: int
    email: str
    role: str


class TokenResponse(BaseModel):
    """accessToken/refreshToken для клиента; token — то же, что access (совместимость с ЛР1)."""

    access_token: str = Field(serialization_alias="accessToken")
    refresh_token: str = Field(serialization_alias="refreshToken")
    token: str
    token_type: str = Field(default="bearer", serialization_alias="tokenType")
    user: UserPublic

    model_config = ConfigDict(populate_by_name=True)


class RefreshBody(BaseModel):
    refresh_token: str = Field(alias="refreshToken")

    model_config = ConfigDict(populate_by_name=True)


class LogoutBody(BaseModel):
    refresh_token: str | None = Field(default=None, alias="refreshToken")

    model_config = ConfigDict(populate_by_name=True)


class ReminderCreate(BaseModel):
    name: str = Field(min_length=1)
    date: str | None = None
    endDate: str | None = None
    periodicity: Literal["daily", "every_2_days", "every_3_days"] | None = "daily"
    time: str | None = None
    dosage: str | None = None
    intake: str | None = None
    reminder: str | None = None
    status: str | None = None


class ReminderStatusBody(BaseModel):
    status: Literal["pending", "taken"]


class ReminderUpdateBody(BaseModel):
    """Частичное обновление полей (статус — только через PATCH /status)."""

    name: str | None = Field(default=None, min_length=1)
    date: str | None = None
    time: str | None = None
    dosage: str | None = None
    intake: str | None = None
    reminder: str | None = None

    @field_validator("date")
    @classmethod
    def validate_date(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
            raise ValueError("date должен быть в формате YYYY-MM-DD")
        return v


class PasswordChangeBody(BaseModel):
    currentPassword: str = Field(min_length=1)
    newPassword: str = Field(min_length=1)


class ReminderResponse(BaseModel):
    id: int
    name: str
    date: str
    time: str
    dosage: str
    intake: str
    reminder: str
    userEmail: str
    status: str
    createdAt: str
    updatedAt: str


class ReminderPageResponse(BaseModel):
    items: list[ReminderResponse]
    total: int
    page: int
    page_size: int = Field(serialization_alias="pageSize")
    total_pages: int = Field(serialization_alias="totalPages")

    model_config = ConfigDict(populate_by_name=True, ser_json_by_alias=True)

    @classmethod
    def build(cls, items: list[ReminderResponse], *, total: int, page: int, page_size: int) -> ReminderPageResponse:
        tp = math.ceil(total / page_size) if total > 0 and page_size > 0 else 0
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=tp,
        )


class AttachmentResponse(BaseModel):
    id: int
    reminder_id: int = Field(serialization_alias="reminderId")
    filename: str
    content_type: str = Field(serialization_alias="contentType")
    size: int
    created_at: str = Field(serialization_alias="createdAt")

    model_config = ConfigDict(populate_by_name=True, ser_json_by_alias=True)


class PresignedDownloadResponse(BaseModel):
    url: str
    expires_in: int = Field(serialization_alias="expiresIn")

    model_config = ConfigDict(populate_by_name=True, ser_json_by_alias=True)


class RoleUpdateBody(BaseModel):
    role: Literal["user", "admin"]


class DrugInfoResponse(BaseModel):
    """Нормализованный ответ openFDA Drug Label (ЛР4)."""

    query: str
    found: bool
    name: str | None = None
    brandNames: list[str] = Field(default_factory=list)
    genericNames: list[str] = Field(default_factory=list)
    purpose: str | None = None
    indications: str | None = None
    warnings: str | None = None
    dosage: str | None = None
    source: str = "openFDA Drug Label API"
    sourceUrl: str | None = None
    error: str | None = None

    model_config = ConfigDict(populate_by_name=True)
