import logging

from app.payments.gateways.base import CheckResult, PaymentGateway, PaymentResult, RefundResult
from app.payments.gateways.mercadopago.client import build_client
from app.payments.gateways.mercadopago.config import CONFIG
from app.payments.gateways.registry import register_gateway

logger = logging.getLogger(__name__)

NOT_AVAILABLE = "Mercado Pago todavía no está disponible. Elegí otro medio de pago."


@register_gateway
class MercadoPagoGateway(PaymentGateway):
    key = "mercadopago"
    label = "Mercado Pago"
    description = "Checkout Pro: tarjetas, cuotas, dinero en cuenta y efectivo. Integración en desarrollo (fase 3)."
    capabilities = frozenset({"redirect", "refund", "webhook"})
    config_schema = CONFIG

    def test_connection(self):
        # GET /users/me is a cheap call that validates the access token
        me = build_client(self.secrets).get("/users/me").data or {}
        return CheckResult(True, f"Token válido (cuenta {me.get('nickname') or me.get('id')})")

    # TODO(fase 3): Checkout Pro preference, payment lookup, refunds, signed webhooks.
    def create_payment(self, amount, currency, order_id, description, customer_email, return_url, **kwargs):
        logger.warning("Mercado Pago payment requested for order %s but the gateway isn't implemented", order_id)
        return PaymentResult(success=False, error_message=NOT_AVAILABLE)

    def verify_payment(self, external_id):
        return PaymentResult(success=False, external_id=external_id, error_message=NOT_AVAILABLE)

    def refund_payment(self, external_id, amount=None):
        return RefundResult(success=False, external_id=external_id, error_message=NOT_AVAILABLE)

    def handle_webhook(self, payload, headers):
        # Ignored until the signature check (x-signature) is implemented
        return PaymentResult(success=False, error_message="Mercado Pago webhooks not implemented")
