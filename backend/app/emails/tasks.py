"""Celery tasks that process the asynchronous email queue.

Emails are enqueued (never sent inline in request handlers), so the web
workers never block on SMTP. Failed sends are retried with exponential
backoff so transient provider errors don't lose messages.
"""
import logging

from app.celery_app import celery
from app.emails.sender import send_email

logger = logging.getLogger(__name__)


@celery.task(
    bind=True,
    name="emails.send",
    max_retries=5,
    default_retry_delay=30,
    acks_late=True,
)
def send_email_task(self, email_key: str, to, context: dict | None = None):
    """Render and deliver a single email. Retries on failure."""
    try:
        send_email(to=to, email_key=email_key, context=context or {})
    except Exception as exc:  # noqa: BLE001 - retry any transport error
        logger.exception("Failed to send email '%s' to %s", email_key, to)
        # Exponential backoff: 30s, 60s, 120s, 240s, 480s
        countdown = 30 * (2 ** self.request.retries)
        raise self.retry(exc=exc, countdown=countdown)
