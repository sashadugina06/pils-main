from __future__ import annotations

import logging
import os
import re
import threading
from urllib.parse import urlparse

import boto3
from botocore.client import Config
from botocore.exceptions import BotoCoreError, ClientError, EndpointConnectionError

from ..config import Settings

logger = logging.getLogger(__name__)

# botocore подхватывает HTTP(S)_PROXY из os.environ; неверный URL (http://::1:port) ломает urllib3.
_PROXY_ENV_KEYS = (
    "HTTP_PROXY",
    "HTTPS_PROXY",
    "ALL_PROXY",
    "http_proxy",
    "https_proxy",
    "all_proxy",
)

# Создание клиента и (при необходимости) временное снятие прокси из env
_minio_client_lock = threading.Lock()


def _is_loopback_minio_host(hostname: str | None) -> bool:
    if not hostname:
        return False
    h = hostname.strip("[]").lower()
    return h in ("localhost", "127.0.0.1", "::1") or h.startswith("127.")


def _build_botocore_config() -> Config:
    """sigv4 + path-style; proxies={} отключает системный прокси для этого клиента (botocore >= 1.9)."""
    kwargs: dict = {
        "signature_version": "s3v4",
        "s3": {"addressing_style": "path"},
        "proxies": {},
    }
    try:
        return Config(**kwargs)
    except TypeError:
        logger.warning("MinIO: Config(proxies={}) не поддерживается этой версией botocore — полагаемся на снятие env для loopback")
        return Config(signature_version="s3v4", s3={"addressing_style": "path"})


def _format_exc_chain(exc: BaseException) -> str:
    parts: list[str] = [f"{type(exc).__name__}: {exc}"]
    cur: BaseException | None = exc.__cause__
    depth = 0
    while cur is not None and depth < 5:
        parts.append(f"caused by {type(cur).__name__}: {cur}")
        cur = cur.__cause__
        depth += 1
    return " | ".join(parts)


class MinioStorageError(Exception):
    """Ошибка MinIO; message — текст для HTTP detail (реальная причина)."""

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


def _client_error_info(err: ClientError) -> tuple[str, int | None]:
    err_body = err.response.get("Error") or {}
    code = (err_body.get("Code") or "") or ""
    meta = err.response.get("ResponseMetadata") or {}
    http = meta.get("HTTPStatusCode")
    return code, http if isinstance(http, int) else None


class MinioService:
    """Обёртка S3 API для MinIO (boto3)."""

    def __init__(self, settings: Settings) -> None:
        self._bucket = (settings.minio_bucket or "").strip()
        if not self._bucket:
            raise ValueError("MINIO_BUCKET не задан")

        endpoint = settings.minio_endpoint.rstrip("/")
        self._endpoint_display = endpoint
        host = urlparse(endpoint).hostname
        self._loopback = _is_loopback_minio_host(host)

        # Резерв копий переменных прокси (только loopback): не восстанавливаем в рантайме,
        # чтобы каждый вызов boto3 не натывался на кривой системный прокси.
        self._saved_proxy_env: dict[str, str] = {}

        bc = _build_botocore_config()

        with _minio_client_lock:
            if self._loopback:
                for key in _PROXY_ENV_KEYS:
                    if key in os.environ:
                        self._saved_proxy_env[key] = os.environ.pop(key)
                if self._saved_proxy_env:
                    logger.info(
                        "MinIO: для loopback временно сняты системные прокси из os.environ: %s "
                        "(копии хранятся в MinioService; boto3 Config(proxies={}) + чистый env для локального S3).",
                        ", ".join(self._saved_proxy_env.keys()),
                    )

            try:
                self._client = boto3.client(
                    "s3",
                    endpoint_url=endpoint,
                    aws_access_key_id=settings.minio_access_key,
                    aws_secret_access_key=settings.minio_secret_key,
                    config=bc,
                    region_name="us-east-1",
                )
            except Exception:
                logger.exception(
                    "MinIO: ошибка создания boto3-клиента endpoint=%s bucket=%s loopback=%s",
                    endpoint,
                    self._bucket,
                    self._loopback,
                )
                raise

        logger.info(
            "MinIO: boto3 S3-клиент создан endpoint=%s bucket=%s loopback=%s proxies_in_config=empty",
            endpoint,
            self._bucket,
            self._loopback,
        )

    def ensure_bucket(self) -> None:
        logger.info("MinIO: ensure_bucket() начало bucket=%s", self._bucket)
        try:
            resp = self._client.list_buckets()
        except ClientError as e:
            code, http = _client_error_info(e)
            logger.exception(
                "MinIO: ensure_bucket list_buckets ClientError code=%s http=%s endpoint=%s",
                code,
                http,
                self._endpoint_display,
            )
            raise MinioStorageError(
                f"list_buckets: {code or 'S3'} — {_format_exc_chain(e)}"
            ) from e
        except (EndpointConnectionError, BotoCoreError) as e:
            logger.exception("MinIO: ensure_bucket list_buckets сеть/transport endpoint=%s", self._endpoint_display)
            raise MinioStorageError(_format_exc_chain(e)) from e
        except Exception as e:
            logger.exception("MinIO: ensure_bucket list_buckets неожиданная ошибка")
            raise MinioStorageError(_format_exc_chain(e)) from e

        names = {b.get("Name") for b in (resp.get("Buckets") or []) if b.get("Name")}
        if self._bucket in names:
            logger.info("MinIO: ensure_bucket() bucket «%s» уже существует", self._bucket)
            return

        logger.info("MinIO: ensure_bucket() создаём bucket «%s»", self._bucket)
        try:
            self._client.create_bucket(Bucket=self._bucket)
            logger.info("MinIO: ensure_bucket() bucket «%s» создан", self._bucket)
        except ClientError as e:
            code, _http = _client_error_info(e)
            if code in ("BucketAlreadyOwnedByYou", "BucketAlreadyExists"):
                logger.info("MinIO: ensure_bucket() bucket «%s» уже есть (гонка)", self._bucket)
                return
            logger.exception("MinIO: ensure_bucket create_bucket «%s»", self._bucket)
            raise MinioStorageError(
                f"create_bucket: {code or 'S3'} — {_format_exc_chain(e)}"
            ) from e
        except (EndpointConnectionError, BotoCoreError) as e:
            logger.exception("MinIO: ensure_bucket create_bucket сеть bucket=%s", self._bucket)
            raise MinioStorageError(_format_exc_chain(e)) from e
        except Exception as e:
            logger.exception("MinIO: ensure_bucket create_bucket неожиданная ошибка")
            raise MinioStorageError(_format_exc_chain(e)) from e

    def put_object(self, *, key: str, body: bytes, content_type: str) -> None:
        ct = content_type or "application/octet-stream"
        logger.info(
            "MinIO: put_object() начало key=%s bytes=%s content_type=%s",
            key,
            len(body),
            ct,
        )
        try:
            self.ensure_bucket()
        except MinioStorageError:
            raise
        except Exception as e:
            logger.exception("MinIO: put_object ensure_bucket")
            raise MinioStorageError(f"ensure_bucket: {_format_exc_chain(e)}") from e

        try:
            self._client.put_object(
                Bucket=self._bucket,
                Key=key,
                Body=body,
                ContentType=ct,
            )
        except ClientError as e:
            code, _http = _client_error_info(e)
            logger.exception("MinIO: put_object ClientError key=%s bucket=%s", key, self._bucket)
            raise MinioStorageError(
                f"put_object S3: {code or '?'} — {_format_exc_chain(e)}"
            ) from e
        except (EndpointConnectionError, BotoCoreError) as e:
            logger.exception("MinIO: put_object сеть key=%s", key)
            raise MinioStorageError(_format_exc_chain(e)) from e
        except Exception as e:
            logger.exception("MinIO: put_object неожиданная ошибка key=%s", key)
            raise MinioStorageError(_format_exc_chain(e)) from e

        logger.info("MinIO: put_object() успешно key=%s bucket=%s", key, self._bucket)

    def delete_object_safe(self, key: str) -> None:
        try:
            self._client.delete_object(Bucket=self._bucket, Key=key)
        except ClientError as e:
            code, _http = _client_error_info(e)
            if code in ("NoSuchKey", "404", "NotFound"):
                logger.debug("MinIO: delete объект уже отсутствует key=%s", key)
                return
            raise

    def presigned_get_url(self, *, key: str, expires_in: int) -> str:
        try:
            return self._client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self._bucket, "Key": key},
                ExpiresIn=expires_in,
            )
        except (ClientError, BotoCoreError, EndpointConnectionError) as e:
            logger.exception("MinIO: presigned_get_url key=%s", key)
            raise MinioStorageError(_format_exc_chain(e)) from e


def sanitize_filename(name: str) -> str:
    base = name.replace("\\", "/").split("/")[-1]
    base = re.sub(r"[^a-zA-Z0-9._-]+", "_", base).strip("._") or "file"
    return base[:180]
