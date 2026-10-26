"""Authentication strategies: how a vendor API authenticates requests."""
from __future__ import annotations

import base64
import json
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Callable
from urllib.parse import urlencode

from app.shared.http.codecs import FormCodec
from app.shared.http.errors import ApiAuthError

if TYPE_CHECKING:
    from app.shared.http.client import ApiClient


@dataclass
class OutgoingRequest:
    method: str
    url: str
    headers: dict = field(default_factory=dict)
    params: dict = field(default_factory=dict)
    data: bytes | None = None


class AuthStrategy(ABC):
    @abstractmethod
    def apply(self, req: OutgoingRequest, client: "ApiClient") -> None: ...

    def invalidate(self) -> None:
        """Called after a 401: drop any cached token so the next try logs in again."""

    def secret_values(self) -> list[str]:
        return []


class NoAuth(AuthStrategy):
    def apply(self, req, client):
        pass


class BearerToken(AuthStrategy):
    def __init__(self, token: str, header: str = "Authorization", prefix: str = "Bearer"):
        self.token, self.header, self.prefix = token, header, prefix

    def apply(self, req, client):
        req.headers[self.header] = f"{self.prefix} {self.token}".strip()

    def secret_values(self):
        return [self.token]


class BasicAuth(AuthStrategy):
    def __init__(self, username: str, password: str):
        self.username, self.password = username, password

    def apply(self, req, client):
        raw = f"{self.username}:{self.password}".encode()
        req.headers["Authorization"] = "Basic " + base64.b64encode(raw).decode()

    def secret_values(self):
        return [self.password]


class ApiKey(AuthStrategy):
    """Static key sent in a header (default) or as a query parameter."""

    def __init__(self, key: str, name: str = "X-API-Key", location: str = "header"):
        self.key, self.name, self.location = key, name, location

    def apply(self, req, client):
        if self.location == "query":
            req.params[self.name] = self.key
        else:
            req.headers[self.name] = self.key

    def secret_values(self):
        return [self.key]


class TokenCache:
    """Process-local token cache (per account). Tokens are short-lived and cheap to renew."""

    _store: dict[str, tuple[str, float]] = {}

    @classmethod
    def get(cls, key: str) -> str | None:
        hit = cls._store.get(key)
        if hit and hit[1] > time.time():
            return hit[0]
        cls._store.pop(key, None)
        return None

    @classmethod
    def set(cls, key: str, token: str, ttl: float) -> None:
        cls._store[key] = (token, time.time() + max(ttl - 30, 30))  # renew a bit early

    @classmethod
    def drop(cls, key: str) -> None:
        cls._store.pop(key, None)


class TokenLogin(AuthStrategy):
    """Vendor-specific login (user/password, client id/secret...) that returns a token.

    ``login(client) -> (token, ttl_seconds)`` is provided by the provider, since
    every vendor shapes it differently; the token is cached per account and the
    request is retried once with a fresh token after a 401.
    """

    def __init__(self, cache_key: str, login: Callable[["ApiClient"], tuple[str, float]],
                 header: str = "Authorization", prefix: str = "Bearer", secrets: list[str] | None = None):
        self.cache_key, self.login, self.header, self.prefix = cache_key, login, header, prefix
        self._secrets = secrets or []

    def apply(self, req, client):
        token = TokenCache.get(self.cache_key)
        if not token:
            token, ttl = self.login(client)
            TokenCache.set(self.cache_key, token, ttl)
        req.headers[self.header] = f"{self.prefix} {token}".strip()

    def invalidate(self):
        TokenCache.drop(self.cache_key)

    def secret_values(self):
        return list(self._secrets)


class OAuth2ClientCredentials(TokenLogin):
    def __init__(self, cache_key: str, token_url: str, client_id: str, client_secret: str, scope: str | None = None):
        def login(client: "ApiClient"):
            form = {"grant_type": "client_credentials", "client_id": client_id, "client_secret": client_secret}
            if scope:
                form["scope"] = scope
            resp = client.raw("POST", token_url, data=urlencode(form).encode(),
                              headers={"Content-Type": FormCodec.content_type, "Accept": "application/json"})
            data = json.loads(resp.content or b"{}")
            if "access_token" not in data:
                raise ApiAuthError("OAuth2 token request failed", resp.status_code)
            return data["access_token"], float(data.get("expires_in", 3600))

        super().__init__(cache_key, login, secrets=[client_secret])





def basic_auth_header(username: str | None, password: str | None) -> dict:
    """Headers for a one-off Basic-authenticated call (e.g. a vendor's login endpoint)."""
    req = OutgoingRequest("GET", "")
    BasicAuth(username or "", password or "").apply(req, None)
    return req.headers
