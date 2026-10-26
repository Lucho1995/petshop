from app.shared.config_fields import ConfigField
from app.shipping.carriers.common import base_url_field

URLS = {"sandbox": "https://apitest.correoargentino.com.ar/micorreo/v1",
        "production": "https://api.correoargentino.com.ar/micorreo/v1"}
TOKEN_TTL_SECONDS = 3600

CONFIG = [
    ConfigField("username", "Usuario MiCorreo", required=True),
    ConfigField("password", "Contraseña MiCorreo", "secret", required=True),
    ConfigField("customer_id", "ID de cliente (customerId)", required=True),
    base_url_field(),
]
