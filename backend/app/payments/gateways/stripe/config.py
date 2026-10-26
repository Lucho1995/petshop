from app.shared.config_fields import ConfigField

CONFIG = [
    ConfigField("secret_key", "Secret key", "secret", required=True, placeholder="sk_live_..."),
    ConfigField("webhook_secret", "Webhook signing secret", "secret", required=True, placeholder="whsec_..."),
    ConfigField("publishable_key", "Publishable key", placeholder="pk_live_..."),
]
