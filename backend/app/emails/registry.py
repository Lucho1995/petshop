"""Declarative registry of transactional email types.

To add a new email:
  1. Create an HTML template in ``app/emails/templates/<file>.html``.
  2. Register it here with ``register_email`` (or add an entry to EMAIL_TYPES).
  3. Call ``EmailService.enqueue("<key>", to, context)`` wherever it's needed.

The subject supports Jinja-style ``{{ var }}`` placeholders rendered with the
same context passed to the template.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class EmailType:
    key: str
    subject: str  # may contain {{ placeholders }}
    template: str  # template filename inside templates/


# Central registry. Add new email types here.
EMAIL_TYPES: dict[str, EmailType] = {}


def register_email(key: str, subject: str, template: str) -> EmailType:
    if key in EMAIL_TYPES:
        raise ValueError(f"Email type '{key}' is already registered")
    email_type = EmailType(key=key, subject=subject, template=template)
    EMAIL_TYPES[key] = email_type
    return email_type


def get_email_type(key: str) -> EmailType:
    try:
        return EMAIL_TYPES[key]
    except KeyError:
        raise ValueError(f"Unknown email type '{key}'")


# --- Registered email types ---

ORDER_CONFIRMATION = register_email(
    key="order_confirmation",
    subject="Confirmación de tu compra #{{ order_number }}",
    template="order_confirmation.html",
)

WELCOME = register_email(
    key="welcome",
    subject="¡Bienvenido a PetShop, {{ first_name }}!",
    template="welcome.html",
)

ORDER_STATUS_UPDATE = register_email(
    key="order_status_update",
    subject="Tu pedido #{{ order_number }} cambió de estado",
    template="order_status_update.html",
)

APPOINTMENT_BOOKED = register_email(
    key="appointment_booked",
    subject="Turno confirmado {{ code }} - {{ date }} {{ time }} hs",
    template="appointment.html",
)

APPOINTMENT_CANCELLED = register_email(
    key="appointment_cancelled",
    subject="Turno cancelado {{ code }}",
    template="appointment.html",
)

APPOINTMENT_RESCHEDULED = register_email(
    key="appointment_rescheduled",
    subject="Turno reprogramado {{ code }} - {{ date }} {{ time }} hs",
    template="appointment.html",
)

APPOINTMENT_REMINDER = register_email(
    key="appointment_reminder",
    subject="Recordatorio: tu turno del {{ date }} a las {{ time }} hs",
    template="appointment.html",
)
