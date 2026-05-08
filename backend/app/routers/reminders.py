from __future__ import annotations

import logging
from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status

from ..api_schemas import (
    AttachmentResponse,
    PresignedDownloadResponse,
    ReminderCreate,
    ReminderPageResponse,
    ReminderResponse,
    ReminderStatusBody,
    ReminderUpdateBody,
)
from ..config import settings
from ..deps import (
    get_attachment_repo,
    get_minio_service,
    get_reminder_repo,
    require_permission,
)
from ..repositories.attachments import AttachmentRepository
from ..repositories.reminders import ReminderRepository
from ..services.minio_service import MinioService, MinioStorageError, sanitize_filename

logger = logging.getLogger(__name__)

router = APIRouter(tags=["reminders"])


def _allowed_attachment_content_type(ct: str | None) -> bool:
    if not ct:
        return False
    if ct == "application/pdf":
        return True
    return ct.startswith("image/")


def _row_to_attachment_response(r: dict) -> AttachmentResponse:
    return AttachmentResponse(
        id=r["id"],
        reminder_id=r["reminderId"],
        filename=r["filename"],
        content_type=r["contentType"],
        size=r["size"],
        created_at=r["createdAt"],
    )


# --- Существующие маршруты (контракт не меняется) ---


@router.get("/reminders", response_model=list[ReminderResponse])
def get_reminders(
    current_user: Annotated[dict, Depends(require_permission("reminders:read_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
):
    user_reminders = reminders.list_for_user(current_user["id"])
    return [ReminderResponse(**r) for r in user_reminders]


@router.post("/reminders", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    body: ReminderCreate,
    current_user: Annotated[dict, Depends(require_permission("reminders:create"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
):
    now = datetime.utcnow().isoformat() + "Z"
    start = body.date or now[:10]
    end = body.endDate or start
    periodicity = body.periodicity or "daily"
    time_val = body.time or "12:00"
    first = reminders.create_many(
        name=body.name,
        start=start,
        end=end,
        periodicity=periodicity,
        time_val=time_val,
        dosage=body.dosage or "",
        intake=body.intake or "",
        reminder=body.reminder or "",
        status=body.status or "pending",
        user_id=current_user["id"],
        user_email=current_user["email"],
    )
    return ReminderResponse(**first)


@router.patch("/reminders/{reminder_id}/status", response_model=ReminderResponse)
def update_reminder_status(
    reminder_id: int,
    body: ReminderStatusBody,
    current_user: Annotated[dict, Depends(require_permission("reminders:update_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
):
    r = reminders.find_owned(reminder_id, current_user["id"])
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")
    reminders.update_status(r, body.status)
    return ReminderResponse(**r)


@router.delete("/reminders/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    reminder_id: int,
    current_user: Annotated[dict, Depends(require_permission("reminders:delete_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
    attachments: AttachmentRepository = Depends(get_attachment_repo),
    minio: MinioService = Depends(get_minio_service),
):
    if not reminders.find_owned(reminder_id, current_user["id"]):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Напоминание не найдено",
        )
    keys = attachments.list_object_keys_for_reminder(reminder_id, current_user["id"])
    if not reminders.delete_owned(reminder_id, current_user["id"]):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Напоминание не найдено",
        )
    attachments.delete_metadata_for_reminder(reminder_id, current_user["id"])
    for key in keys:
        minio.delete_object_safe(key)
    return None


# --- ЛР3: отдельный список с фильтрами (календарь использует GET /reminders) ---


@router.get("/reminders/query", response_model=ReminderPageResponse)
def query_reminders(
    current_user: Annotated[dict, Depends(require_permission("reminders:read_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
    date_from: date | None = Query(None, description="YYYY-MM-DD"),
    date_to: date | None = Query(None, description="YYYY-MM-DD"),
    status: Literal["pending", "taken"] | None = Query(None),
    intake: str | None = Query(None, description="Точное совпадение с полем intake"),
    q: str | None = Query(None, max_length=500, description="Поиск по name, dosage, reminder"),
    sort_by: Literal["date", "createdAt", "updatedAt", "name", "status"] = Query("date"),
    sort_order: Literal["asc", "desc"] = Query("asc"),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    df = date_from.isoformat() if date_from is not None else None
    dt = date_to.isoformat() if date_to is not None else None
    intake_f = intake if intake not in (None, "") else None
    q_f = q.strip() if q and q.strip() else None

    rows, total = reminders.list_for_user_query(
        current_user["id"],
        date_from=df,
        date_to=dt,
        status=status,
        intake=intake_f,
        q=q_f,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    items = [ReminderResponse(**r) for r in rows]
    return ReminderPageResponse.build(items, total=total, page=page, page_size=page_size)


@router.get("/reminders/{reminder_id}", response_model=ReminderResponse)
def get_reminder(
    reminder_id: int,
    current_user: Annotated[dict, Depends(require_permission("reminders:read_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
):
    r = reminders.find_owned(reminder_id, current_user["id"])
    if not r:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")
    return ReminderResponse(**r)


@router.patch("/reminders/{reminder_id}", response_model=ReminderResponse)
def update_reminder_fields(
    reminder_id: int,
    body: ReminderUpdateBody,
    current_user: Annotated[dict, Depends(require_permission("reminders:update_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
):
    patch = body.model_dump(exclude_unset=True)
    if not patch:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Нет полей для обновления")
    updated = reminders.update_owned_fields(
        reminder_id,
        current_user["id"],
        name=patch.get("name"),
        date=patch.get("date"),
        time=patch.get("time"),
        dosage=patch.get("dosage"),
        intake=patch.get("intake"),
        reminder=patch.get("reminder"),
    )
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")
    return ReminderResponse(**updated)


# --- Вложения (MinIO) ---


@router.post(
    "/reminders/{reminder_id}/attachments",
    response_model=AttachmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_attachment(
    reminder_id: int,
    current_user: Annotated[dict, Depends(require_permission("reminders:update_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
    attachments: AttachmentRepository = Depends(get_attachment_repo),
    minio: MinioService = Depends(get_minio_service),
    file: UploadFile = File(...),
):
    if not reminders.find_owned(reminder_id, current_user["id"]):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")

    ct = file.content_type
    if not _allowed_attachment_content_type(ct):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Допустимы только image/* и application/pdf",
        )

    raw = await file.read()
    if len(raw) > settings.max_attachment_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Файл больше {settings.max_attachment_bytes} байт",
        )

    safe = sanitize_filename(file.filename or "file")
    aid = attachments.peek_next_id()
    key = f"u{current_user['id']}/r{reminder_id}/a{aid}_{safe}"

    try:
        minio.put_object(key=key, body=raw, content_type=ct)
    except MinioStorageError as e:
        logger.warning("MinIO POST /attachments reminder_id=%s: %s", reminder_id, e.message)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=e.message,
        ) from e

    row = attachments.create(
        reminder_id=reminder_id,
        user_id=current_user["id"],
        object_key=key,
        filename=file.filename or safe,
        content_type=ct,
        size=len(raw),
    )
    return _row_to_attachment_response(row)


@router.get("/reminders/{reminder_id}/attachments", response_model=list[AttachmentResponse])
def list_attachments(
    reminder_id: int,
    current_user: Annotated[dict, Depends(require_permission("reminders:read_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
    attachments: AttachmentRepository = Depends(get_attachment_repo),
):
    if not reminders.find_owned(reminder_id, current_user["id"]):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")
    rows = attachments.list_for_reminder(reminder_id, current_user["id"])
    return [_row_to_attachment_response(r) for r in rows]


@router.get(
    "/reminders/{reminder_id}/attachments/{attachment_id}/download",
    response_model=PresignedDownloadResponse,
)
def download_attachment_presigned(
    reminder_id: int,
    attachment_id: int,
    current_user: Annotated[dict, Depends(require_permission("reminders:read_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
    attachments: AttachmentRepository = Depends(get_attachment_repo),
    minio: MinioService = Depends(get_minio_service),
):
    if not reminders.find_owned(reminder_id, current_user["id"]):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")
    att = attachments.find_owned(attachment_id, reminder_id, current_user["id"])
    if not att:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Вложение не найдено")
    exp = settings.presigned_download_expires_seconds
    try:
        url = minio.presigned_get_url(key=att["objectKey"], expires_in=exp)
    except MinioStorageError as e:
        logger.warning("MinIO GET presigned download reminder_id=%s attachment_id=%s: %s", reminder_id, attachment_id, e.message)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=e.message,
        ) from e
    return PresignedDownloadResponse(url=url, expires_in=exp)


@router.delete(
    "/reminders/{reminder_id}/attachments/{attachment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_attachment(
    reminder_id: int,
    attachment_id: int,
    current_user: Annotated[dict, Depends(require_permission("reminders:update_own"))],
    reminders: ReminderRepository = Depends(get_reminder_repo),
    attachments: AttachmentRepository = Depends(get_attachment_repo),
    minio: MinioService = Depends(get_minio_service),
):
    if not reminders.find_owned(reminder_id, current_user["id"]):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Напоминание не найдено")
    row = attachments.delete_owned(attachment_id, reminder_id, current_user["id"])
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Вложение не найдено")
    minio.delete_object_safe(row["objectKey"])
    return None
