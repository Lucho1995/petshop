"""Storage for private files (pet photos, medical documents).

Unlike `StorageService` (public product images), nothing stored here is ever
publicly reachable: files are streamed back by the API after an ownership
check. Backends:

- "s3":    a dedicated private bucket (AWS_S3_PRIVATE_BUCKET). Production.
- "local": a folder on disk (PRIVATE_STORAGE_DIR). Development and tests.
"""
import os
import re

from flask import current_app

from app.shared.errors import AppError

# Keys are always generated server-side; this is a second line of defence
# against path traversal in the local backend.
_KEY_RE = re.compile(r"^[a-z0-9][a-z0-9/_.-]{0,250}$")


def _check_key(key: str) -> str:
    if not _KEY_RE.match(key) or ".." in key:
        raise AppError("Invalid file key")
    return key


class PrivateStorage:
    @staticmethod
    def _backend() -> str:
        return current_app.config.get("PRIVATE_STORAGE_BACKEND", "local")

    @staticmethod
    def _local_path(key: str) -> str:
        base = current_app.config.get("PRIVATE_STORAGE_DIR") or os.path.join(
            current_app.instance_path, "private_uploads"
        )
        return os.path.join(base, *_check_key(key).split("/"))

    @staticmethod
    def _bucket() -> str:
        bucket = current_app.config.get("AWS_S3_PRIVATE_BUCKET")
        if not bucket:
            raise AppError("Private storage is not configured", 503)
        return bucket

    @staticmethod
    def _s3():
        import boto3

        return boto3.client("s3", region_name=current_app.config.get("AWS_REGION"))

    @staticmethod
    def put(key: str, data: bytes, content_type: str) -> None:
        _check_key(key)
        if PrivateStorage._backend() == "s3":
            PrivateStorage._s3().put_object(
                Bucket=PrivateStorage._bucket(),
                Key=key,
                Body=data,
                ContentType=content_type,
                ServerSideEncryption="AES256",
            )
            return
        path = PrivateStorage._local_path(key)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as fh:
            fh.write(data)

    @staticmethod
    def get(key: str) -> bytes | None:
        _check_key(key)
        if PrivateStorage._backend() == "s3":
            s3 = PrivateStorage._s3()
            try:
                return s3.get_object(Bucket=PrivateStorage._bucket(), Key=key)["Body"].read()
            except s3.exceptions.NoSuchKey:
                return None
        path = PrivateStorage._local_path(key)
        if not os.path.isfile(path):
            return None
        with open(path, "rb") as fh:
            return fh.read()

    @staticmethod
    def delete(key: str) -> None:
        """Best effort: a leftover orphan file is better than a failed request."""
        try:
            _check_key(key)
            if PrivateStorage._backend() == "s3":
                PrivateStorage._s3().delete_object(Bucket=PrivateStorage._bucket(), Key=key)
            else:
                path = PrivateStorage._local_path(key)
                if os.path.isfile(path):
                    os.remove(path)
        except Exception:  # noqa: BLE001
            current_app.logger.warning("Could not delete private file %s", key, exc_info=True)
