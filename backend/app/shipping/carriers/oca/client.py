"""OCA answers XML and needs no token: the CUIT goes as a query parameter."""
from app.shared.http import ApiClient, XmlCodec
from app.shipping.carriers.oca.config import URLS


def build_client(settings: dict, environment: str) -> ApiClient:
    base = settings.get("base_url") or URLS.get(environment, URLS["sandbox"])
    return ApiClient(base, codec=XmlCodec(), name="oca")
