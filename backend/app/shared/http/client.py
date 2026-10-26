"""ApiClient: transport + AuthStrategy + Codec, with timeouts, one retry,
token renewal after a 401 and secrets redacted from logs and errors."""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

import requests

from app.shared.http.auth import AuthStrategy, NoAuth, OutgoingRequest
from app.shared.http.codecs import Codec, JsonCodec
from app.shared.http.errors import ApiAuthError, ApiError, ApiTimeout, ApiUnavailable

logger = logging.getLogger(__name__)


@dataclass
class ApiResponse:
    status: int
    data: Any
    headers: dict


class ApiClient:
    """One vendor API: base URL + auth + codec, with timeouts, one retry and redacted logs."""

    def __init__(self, base_url: str, auth: AuthStrategy | None = None, codec: Codec | None = None,
                 timeout: tuple[float, float] = (3.0, 8.0), retries: int = 1,
                 session: requests.Session | None = None, name: str = "api"):
        self.base_url = base_url.rstrip("/")
        self.auth = auth or NoAuth()
        self.codec = codec or JsonCodec()
        self.timeout = timeout
        self.retries = retries
        self.session = session or requests.Session()
        self.name = name

    def url(self, path: str) -> str:
        return path if path.startswith(("http://", "https://")) else f"{self.base_url}/{path.lstrip('/')}"

    def _redact(self, text: str) -> str:
        for secret in self.auth.secret_values():
            if secret:
                text = text.replace(secret, "••••")
        return text

    def raw(self, method: str, url: str, **kwargs) -> requests.Response:
        """Bare HTTP call with timeouts and error mapping (no auth, no codec)."""
        try:
            return self.session.request(method, self.url(url), timeout=self.timeout, **kwargs)
        except requests.Timeout:
            raise ApiTimeout(f"{self.name}: timeout calling {method} {url}")
        except requests.RequestException as exc:
            raise ApiUnavailable(self._redact(f"{self.name}: {exc.__class__.__name__}"))

    def request(self, method: str, path: str, *, params: dict | None = None, body: Any = None,
                headers: dict | None = None) -> ApiResponse:
        attempt, reauthed = 0, False
        while True:
            req = OutgoingRequest(method.upper(), self.url(path), dict(headers or {}), dict(params or {}),
                                  self.codec.encode(body))
            if req.data is not None:
                req.headers.setdefault("Content-Type", self.codec.content_type)
            req.headers.setdefault("Accept", self.codec.accept)
            self.auth.apply(req, self)
            try:
                resp = self.raw(req.method, req.url, headers=req.headers, params=req.params or None, data=req.data)
            except ApiError as exc:
                if exc.retryable and attempt < self.retries:
                    attempt += 1
                    continue
                raise
            logger.info("%s %s %s -> %s", self.name, req.method, self._redact(req.url), resp.status_code)

            if resp.status_code == 401 and not reauthed:
                self.auth.invalidate()
                reauthed = True
                continue
            if resp.status_code in (502, 503, 504) and attempt < self.retries:
                attempt += 1
                continue

            try:
                data = self.codec.decode(resp.content)
            except Exception:  # noqa: BLE001 - vendor sent something we can't parse
                data = resp.content[:500].decode(errors="replace")
            if resp.status_code in (401, 403):
                raise ApiAuthError(f"{self.name}: credentials rejected", resp.status_code, data)
            if resp.status_code >= 500:
                raise ApiUnavailable(f"{self.name}: service error {resp.status_code}", resp.status_code, data)
            if resp.status_code >= 400:
                raise ApiError(f"{self.name}: request rejected ({resp.status_code})", resp.status_code, data)
            return ApiResponse(resp.status_code, data, dict(resp.headers))

    def get(self, path, **kw):
        return self.request("GET", path, **kw)

    def post(self, path, **kw):
        return self.request("POST", path, **kw)
