from app.shared.config_fields import ConfigField
from app.shipping.carriers.common import base_url_field

URLS = {"sandbox": "https://apisqa.andreani.com", "production": "https://apis.andreani.com"}
TOKEN_TTL_SECONDS = 12 * 3600

CONFIG = [
    ConfigField("username", "Usuario de la API", required=True),
    ConfigField("password", "Contraseña de la API", "secret", required=True),
    ConfigField("client_number", "Número de cliente", required=True),
    ConfigField("contract_home", "Contrato envío a domicilio", help="Número de contrato del servicio a domicilio"),
    ConfigField("contract_branch", "Contrato envío a sucursal", help="Número de contrato del servicio a sucursal"),
    ConfigField("origin_branch", "Sucursal de origen (opcional)", help="Si despachás desde una sucursal Andreani"),
    base_url_field(),
]
