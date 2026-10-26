from app.shared.config_fields import ConfigField

BASE_URL = "https://api.mercadopago.com"

CONFIG = [
    ConfigField("access_token", "Access token", "secret", required=True, placeholder="APP_USR-..."),
    ConfigField("public_key", "Public key", placeholder="APP_USR-..."),
    ConfigField("webhook_secret", "Clave secreta de notificaciones", "secret",
                help="Panel de Mercado Pago > Tus integraciones > Webhooks"),
]
