"""Encryption at rest for third-party credentials (Fernet: AES-128-CBC + HMAC).

Used by any domain that stores API keys/passwords (carrier accounts, payment
gateway accounts). Secrets are never returned: callers show ``mask()``.
"""
import base64
import hashlib
import json

from cryptography.fernet import Fernet, InvalidToken
from flask import current_app

from app.shared.errors import AppError


def _fernet() -> Fernet:
    key = current_app.config.get("CREDENTIALS_ENCRYPTION_KEY") or ""
    if not key:
        # Development/tests only: production refuses to start without a key
        # (see _check_production_secrets). Derived so dev data stays readable.
        digest = hashlib.sha256(("credentials:" + current_app.config["SECRET_KEY"]).encode()).digest()
        key = base64.urlsafe_b64encode(digest).decode()
    return Fernet(key.encode() if isinstance(key, str) else key)


def encrypt_secrets(secrets: dict) -> bytes | None:
    if not secrets:
        return None
    return _fernet().encrypt(json.dumps(secrets).encode())


def decrypt_secrets(blob: bytes | None) -> dict:
    if not blob:
        return {}
    try:
        return json.loads(_fernet().decrypt(bytes(blob)))
    except InvalidToken:
        # Wrong/rotated key: fail loudly instead of calling the provider without credentials
        raise AppError("Stored credentials can't be decrypted (encryption key changed?)", 500)


def mask(value: str | None) -> str | None:
    """'abcd1234wxyz' -> '••••wxyz' (never the full secret)."""
    if not value:
        return None
    return "••••" + (value[-4:] if len(value) > 8 else "")
