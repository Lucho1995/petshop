"""Periodic appointment tasks (scheduled by Celery beat, see celery_app.py)."""
import logging
from datetime import timedelta

from app.celery_app import celery

logger = logging.getLogger(__name__)

REMINDER_HOURS_BEFORE = 24


@celery.task(name="appointments.send_reminders")
def send_appointment_reminders() -> int:
    """Email a reminder for confirmed appointments starting within 24 hours."""
    from app.extensions import db
    from app.appointments.models import Appointment
    from app.appointments.services import now_utc
    from app.emails.service import EmailService

    now = now_utc()
    due = Appointment.query.filter(
        Appointment.status == Appointment.Status.CONFIRMED,
        Appointment.reminder_sent_at.is_(None),
        Appointment.start_at > now,
        Appointment.start_at <= now + timedelta(hours=REMINDER_HOURS_BEFORE),
    ).all()

    sent = 0
    for appt in due:
        # Claim the row atomically so overlapping runs never send twice
        claimed = (
            Appointment.query
            .filter(Appointment.id == appt.id, Appointment.reminder_sent_at.is_(None))
            .update({"reminder_sent_at": now}, synchronize_session=False)
        )
        db.session.commit()
        if claimed:
            EmailService.send_appointment_notice(appt, "reminder")
            sent += 1

    logger.info("Appointment reminders sent: %s", sent)
    return sent
