"""Errors raised by ApiClient. ``retryable`` hints whether trying again may help."""
from typing import Any


class ApiError(Exception):
    """A vendor call failed. ``retryable`` hints whether trying again may help."""

    retryable = False

    def __init__(self, message: str, status: int | None = None, body: Any = None):
        super().__init__(message)
        self.status = status
        self.body = body


class ApiAuthError(ApiError):
    pass


class ApiTimeout(ApiError):
    retryable = True


class ApiUnavailable(ApiError):
    retryable = True
