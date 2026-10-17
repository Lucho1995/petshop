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

_WEEKDAYS_ES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
_MONTHS_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
              "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
_PET_TYPES_ES = {
    "dog": "perro", "cat": "gato", "bird": "ave", "fish": "pez", "rabbit": "conejo",
    "rodent": "roedor", "reptile": "reptil", "other": "otro",
}


def _format_date_es(dt) -> str:
    """e.g. 'lunes 20 de octubre' (locale independent)."""
    return f"{_WEEKDAYS_ES[dt.weekday()]} {dt.day} de {_MONTHS_ES[dt.month - 1]}"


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
    def send_appointment_notice(appointment, kind: str, previous_start_at=None) -> None:
        """kind: booked | cancelled | rescheduled | reminder"""
        from flask import current_app
        from app.appointments.services import as_utc, clinic_tz

        texts = {
            "booked": ("¡Tu turno está confirmado!", "Te esperamos en la veterinaria. Estos son los datos de tu turno:"),
            "cancelled": ("Tu turno fue cancelado", "El siguiente turno quedó cancelado y el horario fue liberado:"),
            "rescheduled": ("Tu turno fue reprogramado", "Actualizamos tu turno con el nuevo horario:"),
            "reminder": ("Recordatorio de turno", "Te recordamos que se acerca tu turno en la veterinaria:"),
        }
        headline, message = texts[kind]
        tz = clinic_tz()
        start = as_utc(appointment.start_at).astimezone(tz)
        context = {
            "headline": headline,
            "message": message,
            "appointment_id": appointment.id,
            "code": appointment.code,
            "owner_name": appointment.owner_name,
            "date": _format_date_es(start),
            "time": start.strftime("%H:%M"),
            "vet_name": appointment.vet.full_name,
            "pet_name": appointment.pet_name,
            "pet_type": _PET_TYPES_ES.get(appointment.pet_type, appointment.pet_type),
            "cancel_reason": appointment.cancel_reason if kind == "cancelled" else None,
            "show_policy": kind in ("booked", "rescheduled", "reminder"),
            "cancel_min_hours": current_app.config["APPOINTMENT_CANCEL_MIN_HOURS"],
        }
        if previous_start_at is not None:
            prev = as_utc(previous_start_at).astimezone(tz)
            context["previous_datetime"] = f"{_format_date_es(prev)} {prev:%H:%M}"
        EmailService.enqueue(f"appointment_{kind}", appointment.owner_email, context)

    @staticmethod
    def send_order_status_update(order) -> None:
        context = {
            "first_name": order.user.first_name,
            "order_number": order.order_number,
            "status": order.status,
        }
        EmailService.enqueue("order_status_update", order.user.email, context)
