"""Payment gateway contract."""
from dataclasses import dataclass
from decimal import Decimal
from typing import ClassVar, Optional

from app.shared.config_fields import ConfigField


@dataclass
class PaymentResult:
    success: bool
    external_id: Optional[str] = None
    status: str = "pending"
    redirect_url: Optional[str] = None
    error_message: Optional[str] = None
    raw_response: Optional[dict] = None
    # Webhooks: what was actually paid (checked against the order) and the
    # gateway's event id (to process each notification only once)
    amount: Optional[Decimal] = None
    currency: Optional[str] = None
    event_id: Optional[str] = None


@dataclass
class RefundResult:
    success: bool
    external_id: Optional[str] = None
    error_message: Optional[str] = None
    raw_response: Optional[dict] = None


@dataclass
class CheckResult:
    ok: bool
    message: str = ""


class PaymentGateway:
    """A payment provider (Stripe, Mercado Pago...). Card data never touches our
    servers: gateways redirect to (or embed) the provider's own checkout."""

    key: ClassVar[str]
    label: ClassVar[str]
    description: ClassVar[str] = ""
    config_schema: ClassVar[list[ConfigField]] = []
    capabilities: ClassVar[frozenset] = frozenset()   # "redirect", "embedded", "refund", "webhook"...

    def __init__(self, settings: dict | None = None, secrets: dict | None = None,
                 environment: str = "sandbox", account_id: str | None = None):
        self.settings = settings or {}
        self.secrets = secrets or {}
        self.environment = environment
        self.account_id = account_id

    def setting(self, key: str, default=None):
        value = self.settings.get(key)
        return default if value in (None, "") else value

    def test_connection(self) -> CheckResult:
        return CheckResult(True, "Sin prueba de conexión disponible")

    def create_payment(self, amount: float, currency: str, order_id: str, description: str,
                       customer_email: str, return_url: str, **kwargs) -> PaymentResult:
        raise NotImplementedError

    def verify_payment(self, external_id: str) -> PaymentResult:
        raise NotImplementedError

    def refund_payment(self, external_id: str, amount: float = None) -> RefundResult:
        raise NotImplementedError

    def handle_webhook(self, payload, headers: dict) -> PaymentResult:
        """Validate the notification and normalize it (raw body bytes or parsed dict)."""
        raise NotImplementedError

    @classmethod
    def catalog_entry(cls) -> dict:
        return {
            "key": cls.key,
            "label": cls.label,
            "description": cls.description,
            "requires_account": True,
            "capabilities": sorted(cls.capabilities),
            "fields": [f.to_dict() for f in cls.config_schema],
        }
