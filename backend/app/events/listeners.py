"""Concrete event listeners.

Every listener here is a pure function that receives the event payload dict.
They are wired to events via ``@listen_for`` decorators.

These functions run inside the Celery worker, so they can safely:
  - read/write the database
  - enqueue further Celery tasks
  - send emails / push notifications
"""
import logging

from app.events.registry import listen_for
from app.emails.service import EmailService
from app.extensions import db
from app.orders.models import Order
from app.auth.models import User

logger = logging.getLogger(__name__)


@listen_for("order.created")
def on_order_created(payload: dict) -> None:
    """Send order confirmation email to the buyer."""
    order_id = payload.get("order_id")
    order = Order.query.get(order_id)
    if not order:
        logger.warning("Order %s not found; skipping confirmation email", order_id)
        return

    logger.info("Sending confirmation email for order %s", order.order_number)
    EmailService.send_order_confirmation(order)


@listen_for("order.status_changed")
def on_order_status_changed(payload: dict) -> None:
    """Send status update email to the buyer."""
    order_id = payload.get("order_id")
    order = Order.query.get(order_id)
    if not order:
        logger.warning("Order %s not found; skipping status email", order_id)
        return

    logger.info("Sending status update email for order %s (status %s)", order.order_number, order.status)
    EmailService.send_order_status_update(order)


@listen_for("user.registered")
def on_user_registered(payload: dict) -> None:
    """Send welcome email to the newly registered user."""
    user_id = payload.get("user_id")
    user = User.query.get(user_id)
    if not user:
        logger.warning("User %s not found; skipping welcome email", user_id)
        return

    logger.info("Sending welcome email to user %s", user.email)
    EmailService.send_welcome(user)
