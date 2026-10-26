"""How Mercado Pago authenticates: a Bearer access token on every call."""
from app.payments.gateways.mercadopago.config import BASE_URL
from app.shared.http import ApiClient, BearerToken, JsonCodec


def build_client(secrets: dict) -> ApiClient:
    return ApiClient(BASE_URL, BearerToken(secrets.get("access_token", "")), JsonCodec(), name="mercadopago")
