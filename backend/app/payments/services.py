from datetime import datetime, timezone

from app.extensions import db
from app.payments.models import Payment
from app.orders.models import Order
from app.payments.providers import get_provider
from app.shared.errors import NotFoundError, AppError


class PaymentService:
    @staticmethod
    def create_payment(user_id: str, data: dict) -> dict:
        order = Order.query.filter_by(id=data["order_id"], user_id=user_id).first()
        if not order:
            raise NotFoundError("Order not found")

        if order.payment and order.payment.status in ("completed", "processing"):
            raise AppError("Payment already initiated for this order")

        provider = get_provider(data["provider"])
        result = provider.create_payment(
            amount=float(order.total),
            currency=order.currency,
            order_id=order.id,
            description=f"PetShop Order {order.order_number}",
            customer_email=order.user.email,
            return_url=data["return_url"],
        )

        if not result.success:
            raise AppError(f"Payment creation failed: {result.error_message}")

        payment = Payment.query.filter_by(order_id=order.id).first()
        if payment:
            payment.provider = data["provider"]
            payment.external_id = result.external_id
            payment.status = result.status
        else:
            payment = Payment(
                order_id=order.id,
                provider=data["provider"],
                external_id=result.external_id,
                status=result.status,
                amount=order.total,
                currency=order.currency,
            )
            db.session.add(payment)

        db.session.commit()

        return {
            "payment_id": payment.id,
            "redirect_url": result.redirect_url,
            "status": payment.status,
        }

    @staticmethod
    def handle_webhook(provider_name: str, payload, headers: dict) -> None:
        """Process a provider webhook.

        :param payload: raw request body (bytes for Stripe, dict for MercadoPago)
        :param headers: request headers
        """
        provider = get_provider(provider_name)
        result = provider.handle_webhook(payload, headers)

        if not result.external_id:
            return

        payment = Payment.query.filter_by(external_id=result.external_id).first()
        if not payment:
            return

        payment.status = result.status
        payment.metadata_json = result.raw_response or {}

        if result.status == "completed":
            payment.paid_at = datetime.now(timezone.utc)
            payment.order.status = Order.Status.CONFIRMED

        elif result.status == "failed":
            payment.order.status = Order.Status.CANCELLED

        db.session.commit()

    @staticmethod
    def get_payment(order_id: str, user_id: str) -> Payment:
        order = Order.query.filter_by(id=order_id, user_id=user_id).first()
        if not order:
            raise NotFoundError("Order not found")
        if not order.payment:
            raise NotFoundError("No payment found for this order")
        return order.payment
