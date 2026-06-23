import logging

import stripe as stripe_lib
from flask import current_app

from app.extensions import db
from app.orders.models import Order
from app.payments.providers.base import PaymentProvider, PaymentResult, RefundResult

logger = logging.getLogger(__name__)


class StripeProvider(PaymentProvider):
    def __init__(self):
        self.secret_key = current_app.config.get("STRIPE_SECRET_KEY", "")
        self.webhook_secret = current_app.config.get("STRIPE_WEBHOOK_SECRET", "")
        stripe_lib.api_key = self.secret_key

    def _client(self):
        return stripe_lib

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
        order = Order.query.get(order_id)
        if not order:
            return PaymentResult(success=False, error_message="Order not found")

        try:
            line_items = []
            for item in order.items:
                line_items.append({
                    "price_data": {
                        "currency": currency.lower(),
                        "product_data": {"name": f"{item.product_name} — {item.variant_name}"},
                        "unit_amount": int(item.unit_price * 100),  # cents
                    },
                    "quantity": item.quantity,
                })

            session = self._client().checkout.Session.create(
                payment_method_types=["card"],
                line_items=line_items,
                mode="payment",
                success_url=f"{return_url}?success=true&session_id={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{return_url}?cancel=true",
                client_reference_id=order_id,
                customer_email=customer_email,
                metadata={"order_number": order.order_number, "order_id": order_id},
            )

            logger.info("Stripe checkout session created: %s for order %s", session.id, order_id)
            return PaymentResult(
                success=True,
                external_id=session.id,
                status="pending",
                redirect_url=session.url,
            )
        except stripe_lib._error.AuthenticationError as exc:
            logger.error("Stripe authentication failed for order %s: %s", order_id, exc)
            return PaymentResult(
                success=False,
                error_message="Error de configuración del proveedor de pagos. Contactá al soporte."
            )
        except stripe_lib._error.InvalidRequestError as exc:
            logger.error("Stripe invalid request for order %s: %s", order_id, exc)
            return PaymentResult(
                success=False,
                error_message="Datos del pedido inválidos. Revisá tu carrito e intentá de nuevo."
            )
        except Exception as exc:
            logger.exception("Stripe checkout session creation failed for order %s", order_id)
            return PaymentResult(
                success=False,
                error_message="No se pudo conectar con el proveedor de pagos. Intentá más tarde o elegí otro medio de pago."
            )

    def verify_payment(self, external_id: str) -> PaymentResult:
        try:
            session = self._client().checkout.Session.retrieve(external_id)
            status = "completed" if session.payment_status == "paid" else "pending"
            return PaymentResult(success=True, external_id=external_id, status=status)
        except Exception as exc:
            logger.exception("Stripe session retrieval failed: %s", external_id)
            return PaymentResult(success=False, error_message=str(exc))

    def refund_payment(self, external_id: str, amount: float = None) -> RefundResult:
        try:
            session = self._client().checkout.Session.retrieve(external_id)
            refund_kwargs = {"payment_intent": session.payment_intent}
            if amount:
                refund_kwargs["amount"] = int(amount * 100)
            refund = self._client().Refund.create(**refund_kwargs)
            return RefundResult(success=True, external_id=refund.id, raw_response=refund.to_dict())
        except Exception as exc:
            logger.exception("Stripe refund failed: %s", external_id)
            return RefundResult(success=False, error_message=str(exc))

    def handle_webhook(self, payload: bytes, headers: dict) -> PaymentResult:
        """Validate Stripe signature and process the event.

        :param payload: raw request body (bytes)
        :param headers: request headers dict
        """
        sig_header = headers.get("Stripe-Signature", "")
        try:
            event = self._client().Webhook.construct_event(
                payload, sig_header, self.webhook_secret
            )
        except self._client().error.SignatureVerificationError:
            logger.warning("Stripe webhook signature verification failed")
            return PaymentResult(success=False, error_message="Invalid signature")
        except Exception as exc:
            logger.exception("Stripe webhook construction failed")
            return PaymentResult(success=False, error_message=str(exc))

        event_type = event.get("type", "")
        obj = event.get("data", {}).get("object", {})
        external_id = obj.get("id", "")

        status_map = {
            "checkout.session.completed": "completed",
            "checkout.session.async_payment_failed": "failed",
            "checkout.session.expired": "failed",
        }

        status = status_map.get(event_type, "pending")

        logger.info(
            "Stripe webhook received: type=%s external_id=%s status=%s",
            event_type, external_id, status,
        )

        return PaymentResult(
            success=True,
            external_id=external_id,
            status=status,
            raw_response=event,
        )
