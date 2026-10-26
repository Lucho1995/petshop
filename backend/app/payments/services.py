import logging
from datetime import datetime, timezone
from decimal import Decimal

from app.extensions import db
from app.payments.models import Payment, PaymentEvent
from app.orders.models import Order
from app.orders.services import OrderService
from app.payments.gateways.registry import get_gateway
from app.shared.errors import NotFoundError, AppError

logger = logging.getLogger(__name__)


def _webhook_account(gateway: str):
    """Credentials to validate a gateway's notifications: its active platform
    account (None = legacy environment variables)."""
    from app.payments.models import PaymentGatewayAccount

    return (PaymentGatewayAccount.query
            .filter_by(gateway=gateway, is_active=True, store_id=None)
            .order_by(PaymentGatewayAccount.created_at).first())


class PaymentService:
    @staticmethod
    def create_payment(user_id: str, data: dict) -> dict:
        order = Order.query.filter_by(id=data["order_id"], user_id=user_id).first()
        if not order:
            raise NotFoundError("Order not found")

        if order.payment and order.payment.status in ("completed", "processing"):
            raise AppError("Payment already initiated for this order")

        # The order decides how it's paid: the client can't switch providers
        provider_name = order.payment_method.provider if order.payment_method else data["provider"]
        if provider_name == "manual":
            raise AppError("This order is paid offline (transfer/cash)")
        data = {**data, "provider": provider_name}
        provider = get_gateway(provider_name, order.payment_method.account if order.payment_method else None)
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
    def handle_webhook(provider_name: str, payload, headers: dict) -> str:
        """Process a provider webhook. Returns the outcome (for logs and tests).

        - Each event is recorded once (PaymentEvent): re-deliveries are no-ops.
        - A payment only moves forward from pending/processing: a late "failed"
          can't undo a completed payment.
        - "completed" is accepted only if amount and currency match the order;
          otherwise the payment stays in review and the order isn't confirmed.
        - A failed/expired payment cancels the order and releases its stock.
        """
        provider = get_gateway(provider_name, _webhook_account(provider_name))
        result = provider.handle_webhook(payload, headers)
        if not result.success or not result.external_id:
            return "ignored"

        event_id = result.event_id or f"{result.external_id}:{result.status}"
        if PaymentEvent.query.filter_by(provider=provider_name, event_id=event_id).first():
            return "duplicate"
        event = PaymentEvent(provider=provider_name, event_id=event_id, external_id=result.external_id,
                             status=result.status, payload=result.raw_response or {})
        db.session.add(event)

        payment = Payment.query.filter_by(external_id=result.external_id).with_for_update().first()
        if not payment:
            event.outcome = "unknown_payment"
            db.session.commit()
            return event.outcome

        if payment.status not in (Payment.Status.PENDING, Payment.Status.PROCESSING) or result.status == payment.status:
            event.outcome = "ignored"
            db.session.commit()
            return event.outcome

        order = payment.order
        if result.status == Payment.Status.COMPLETED:
            expected = Decimal(str(order.total)).quantize(Decimal("0.01"))
            paid = result.amount.quantize(Decimal("0.01")) if result.amount is not None else None
            currency_ok = not result.currency or result.currency.upper() == (order.currency or "ARS").upper()
            if paid is None or paid != expected or not currency_ok:
                logger.error("Payment amount mismatch for order %s: paid %s %s, expected %s %s",
                             order.order_number, paid, result.currency, expected, order.currency)
                payment.status = Payment.Status.PROCESSING
                payment.metadata_json = {**(payment.metadata_json or {}), "review": "amount_mismatch",
                                         "paid_amount": str(paid), "paid_currency": result.currency}
                event.outcome = "amount_mismatch"
                db.session.commit()
                return event.outcome
            payment.status = Payment.Status.COMPLETED
            payment.paid_at = datetime.now(timezone.utc)
            if order.status == Order.Status.PENDING:
                order.status = Order.Status.CONFIRMED
        elif result.status == Payment.Status.FAILED:
            payment.status = Payment.Status.FAILED
            OrderService.cancel_and_release(order)
        else:
            payment.status = result.status

        payment.metadata_json = {**(payment.metadata_json or {}), "last_event": event_id}
        event.outcome = "applied"
        db.session.commit()
        return event.outcome

    @staticmethod
    def get_payment(order_id: str, user_id: str) -> Payment:
        order = Order.query.filter_by(id=order_id, user_id=user_id).first()
        if not order:
            raise NotFoundError("Order not found")
        if not order.payment:
            raise NotFoundError("No payment found for this order")
        return order.payment
