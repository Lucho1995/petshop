import os
import logging

from app.payments.providers.base import PaymentProvider, PaymentResult, RefundResult

logger = logging.getLogger(__name__)


class StripeProvider(PaymentProvider):
    def __init__(self):
        self.secret_key = os.getenv("STRIPE_SECRET_KEY", "")
        self.webhook_secret = os.getenv("STRIPE_WEBHOOK_SECRET", "")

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
        # TODO: Implement Stripe Checkout Session
        # https://stripe.com/docs/api/checkout/sessions/create
        logger.info(f"Stripe: Creating payment for order {order_id}, amount={amount}")
        return PaymentResult(
            success=True,
            external_id=f"stripe_placeholder_{order_id}",
            status="pending",
            redirect_url=f"{return_url}?order_id={order_id}",
        )

    def verify_payment(self, external_id: str) -> PaymentResult:
        # TODO: Retrieve Stripe Checkout Session
        logger.info(f"Stripe: Verifying payment {external_id}")
        return PaymentResult(success=True, external_id=external_id, status="pending")

    def refund_payment(self, external_id: str, amount: float = None) -> RefundResult:
        # TODO: Create Stripe Refund
        logger.info(f"Stripe: Refunding payment {external_id}")
        return RefundResult(success=True, external_id=external_id)

    def handle_webhook(self, payload: dict, headers: dict) -> PaymentResult:
        # TODO: Validate stripe signature and process event
        logger.info(f"Stripe: Processing webhook")
        event_type = payload.get("type", "")
        external_id = payload.get("data", {}).get("object", {}).get("id", "")

        status_map = {
            "checkout.session.completed": "completed",
            "payment_intent.payment_failed": "failed",
        }

        return PaymentResult(
            success=True,
            external_id=external_id,
            status=status_map.get(event_type, "pending"),
        )
