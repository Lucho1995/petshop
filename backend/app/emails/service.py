"""High-level email API used by the rest of the application.

Always enqueues onto the Celery queue so callers (request handlers) never
block on email delivery. Convenience methods build the template context from
domain objects so call sites stay clean, e.g.::

    EmailService.send_order_confirmation(order)
    EmailService.send_welcome(user)

To add a new email, register it in ``registry.py`` and either call
``EmailService.enqueue("<key>", to, context)`` directly or add a helper here.
"""
import logging

logger = logging.getLogger(__name__)


class EmailService:
    @staticmethod
    def enqueue(email_key: str, to, context: dict | None = None) -> None:
        """Push an email onto the async queue. Safe to call from requests."""
        from app.emails.tasks import send_email_task

        if not to:
            logger.warning("Skipping email '%s': no recipient", email_key)
            return

        send_email_task.delay(email_key=email_key, to=to, context=context or {})

    # --- Convenience helpers (one per email type) ---

    @staticmethod
    def send_order_confirmation(order) -> None:
        items = [
            {
                "product_name": item.product_name,
                "variant_name": item.variant_name,
                "quantity": item.quantity,
                "unit_price": f"{item.unit_price:.2f}",
                "subtotal": f"{item.subtotal:.2f}",
            }
            for item in order.items
        ]
        context = {
            "first_name": order.user.first_name,
            "order_number": order.order_number,
            "items": items,
            "subtotal": f"{order.subtotal:.2f}",
            "tax_amount": f"{order.tax_amount:.2f}",
            "shipping_cost": f"{order.shipping_cost:.2f}",
            "discount_amount": f"{order.discount_amount:.2f}",
            "total": f"{order.total:.2f}",
            "currency": order.currency,
        }
        EmailService.enqueue("order_confirmation", order.user.email, context)

    @staticmethod
    def send_welcome(user) -> None:
        context = {"first_name": user.first_name}
        EmailService.enqueue("welcome", user.email, context)

    @staticmethod
    def send_order_status_update(order) -> None:
        context = {
            "first_name": order.user.first_name,
            "order_number": order.order_number,
            "status": order.status,
        }
        EmailService.enqueue("order_status_update", order.user.email, context)
