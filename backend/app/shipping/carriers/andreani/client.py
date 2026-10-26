"""How Andreani authenticates: GET /login with Basic auth returns a token in the
``x-authorization-token`` header, sent back on every call in that same header."""
from app.shared.http import ApiClient, ApiError, JsonCodec, TokenLogin, basic_auth_header
from app.shipping.carriers.andreani.config import TOKEN_TTL_SECONDS, URLS


def build_client(settings: dict, secrets: dict, environment: str, account_id: str | None) -> ApiClient:
    base = settings.get("base_url") or URLS.get(environment, URLS["sandbox"])

    def login(client: ApiClient):
        resp = client.raw("GET", "/login", headers=basic_auth_header(settings.get("username"), secrets.get("password")))
        token = resp.headers.get("x-authorization-token")
        if resp.status_code != 200 or not token:
            raise ApiError("Andreani: login rejected", resp.status_code)
        return token, TOKEN_TTL_SECONDS

    auth = TokenLogin(f"andreani:{account_id}", login, header="x-authorization-token", prefix="",
                      secrets=[secrets.get("password", "")])
    return ApiClient(base, auth, JsonCodec(), name="andreani")
