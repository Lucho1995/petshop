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


# --- Vet appointments ---

_APPOINTMENT_NOTIFICATIONS = {
    "booked": ("Turno confirmado", "Tu turno {code} quedó confirmado."),
    "cancelled": ("Turno cancelado", "Tu turno {code} fue cancelado."),
    "rescheduled": ("Turno reprogramado", "Tu turno {code} fue reprogramado."),
}


def _notify_appointment(payload: dict, kind: str) -> None:
    from datetime import datetime

    from app.appointments.models import Appointment
    from app.notifications.services import NotificationService

    appt = Appointment.query.get(payload.get("appointment_id"))
    if not appt:
        logger.warning("Appointment %s not found; skipping %s notice", payload.get("appointment_id"), kind)
        return

    previous = payload.get("previous_start_at")
    EmailService.send_appointment_notice(
        appt, kind, datetime.fromisoformat(previous) if previous else None
    )
    title, message = _APPOINTMENT_NOTIFICATIONS[kind]
    NotificationService.create_notification(
        user_id=appt.user_id,
        type="appointment",
        title=title,
        message=message.format(code=appt.code),
        reference_type="appointment",
        reference_id=appt.id,
    )


@listen_for("appointment.booked")
def on_appointment_booked(payload: dict) -> None:
    _notify_appointment(payload, "booked")


@listen_for("appointment.cancelled")
def on_appointment_cancelled(payload: dict) -> None:
    _notify_appointment(payload, "cancelled")


@listen_for("appointment.rescheduled")
def on_appointment_rescheduled(payload: dict) -> None:
    _notify_appointment(payload, "rescheduled")
