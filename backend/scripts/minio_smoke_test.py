#!/usr/bin/env python3
"""
Минимальная проверка MinIO (S3 API): подключение, upload, presigned URL, delete.

Установка: из каталога backend
  pip install -r requirements.txt

Переменные окружения (можно положить в backend/.env):
  MINIO_ENDPOINT   — например http://127.0.0.1:9000
  MINIO_ACCESS_KEY — как MINIO_ROOT_USER в compose
  MINIO_SECRET_KEY — как MINIO_ROOT_PASSWORD
  MINIO_BUCKET     — имя bucket (скрипт создаст, если нет)

Запуск:
  cd backend && python scripts/minio_smoke_test.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

os.environ.pop("HTTP_PROXY", None)
os.environ.pop("HTTPS_PROXY", None)
os.environ.pop("http_proxy", None)
os.environ.pop("https_proxy", None)
os.environ.pop("ALL_PROXY", None)
os.environ.pop("all_proxy", None)
os.environ["NO_PROXY"] = "*"
os.environ["no_proxy"] = "*"

# backend/ в PYTHONPATH при запуске из backend
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

import boto3
from botocore.client import Config
from botocore.exceptions import ClientError


def client_s3():
    endpoint = os.getenv("MINIO_ENDPOINT", "http://127.0.0.1:9000").rstrip("/")
    key = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
    secret = os.getenv("MINIO_SECRET_KEY", "minioadmin")
    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=key,
        aws_secret_access_key=secret,
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
        region_name="us-east-1",
    )


def ensure_bucket(s3, bucket: str) -> None:
    try:
        s3.head_bucket(Bucket=bucket)
        print(f"OK: bucket '{bucket}' существует")
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "")
        if code in ("404", "NoSuchBucket"):
            s3.create_bucket(Bucket=bucket)
            print(f"OK: создан bucket '{bucket}'")
        else:
            raise


def main() -> int:
    bucket = os.getenv("MINIO_BUCKET", "pils-lab3")
    s3 = client_s3()

    # 1) Проверка подключения
    try:
        s3.list_buckets()
        print("OK: подключение к MinIO (list_buckets)")
    except Exception as e:
        print(f"Ошибка подключения: {e}")
        return 1

    ensure_bucket(s3, bucket)

    key = "smoke/hello.txt"
    body = b"Hello from PILS lab3 MinIO smoke test\n"

    # 2) Upload
    s3.put_object(Bucket=bucket, Key=key, Body=body, ContentType="text/plain")
    print(f"OK: upload s3://{bucket}/{key}")

    # 3) Presigned URL (GET, 1 час)
    url = s3.generate_presigned_url(
        "get_object",
        Params={"Bucket": bucket, "Key": key},
        ExpiresIn=3600,
    )
    print("OK: presigned GET URL (действует 1 час):")
    print(url)

    # 4) Delete
    s3.delete_object(Bucket=bucket, Key=key)
    print(f"OK: delete s3://{bucket}/{key}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
