import os
import logging

from app.payments.providers.base import PaymentProvider, PaymentResult, RefundResult

logger = logging.getLogger(__name__)


class MercadoPagoProvider(PaymentProvider):
    def __init__(self):
        self.access_token = os.getenv("MERCADOPAGO_ACCESS_TOKEN", "")
        self.base_url = "https://api.mercadopago.com"

    def create_payment(
        self,
        amount: float,
        currency: str,
        order_id: str,
        description: str,
        customer_email: str,
        return_url: str,
        **kwargs,
    ) -> PaymentResult:
        # TODO: Implement MercadoPago Checkout Pro integration
        # https://www.mercadopago.com.ar/developers/es/docs/checkout-pro
        logger.info(f"MercadoPago: Creating payment for order {order_id}, amount={amount}")
        return PaymentResult(
            success=True,
            external_id=f"mp_placeholder_{order_id}",
            status="pending",
            redirect_url=f"{return_url}?order_id={order_id}",
        )

    def verify_payment(self, external_id: str) -> PaymentResult:
        # TODO: GET /v1/payments/{external_id}
        logger.info(f"MercadoPago: Verifying payment {external_id}")
        return PaymentResult(success=True, external_id=external_id, status="pending")

    def refund_payment(self, external_id: str, amount: float = None) -> RefundResult:
        # TODO: POST /v1/payments/{external_id}/refunds
        logger.info(f"MercadoPago: Refunding payment {external_id}")
        return RefundResult(success=True, external_id=external_id)

    def handle_webhook(self, payload, headers: dict) -> PaymentResult:
        # TODO: Validate signature and process IPN notification
        import json

        if isinstance(payload, bytes):
            payload = json.loads(payload)
        logger.info("MercadoPago: Processing webhook")
        action = payload.get("action", "")
        external_id = str(payload.get("data", {}).get("id", ""))

        status_map = {
            "payment.created": "processing",
            "payment.updated": "processing",
        }

        return PaymentResult(
            success=True,
            external_id=external_id,
            status=status_map.get(action, "pending"),
        )
