"""How MiCorreo authenticates: POST /token with Basic auth returns {"token": ...},
sent as a Bearer token on every call."""
from app.shared.http import ApiClient, ApiError, JsonCodec, TokenLogin, basic_auth_header
from app.shipping.carriers.correo_argentino.config import TOKEN_TTL_SECONDS, URLS


def build_client(settings: dict, secrets: dict, environment: str, account_id: str | None) -> ApiClient:
    base = settings.get("base_url") or URLS.get(environment, URLS["sandbox"])

    def login(client: ApiClient):
        resp = client.raw("POST", "/token", headers=basic_auth_header(settings.get("username"), secrets.get("password")))
        try:
            token = resp.json().get("token")
        except ValueError:
            token = None
        if resp.status_code != 200 or not token:
            raise ApiError("Correo Argentino: login rejected", resp.status_code)
        return token, TOKEN_TTL_SECONDS

    auth = TokenLogin(f"correo:{account_id}", login, secrets=[secrets.get("password", "")])
    return ApiClient(base, auth, JsonCodec(), name="correo_argentino")
