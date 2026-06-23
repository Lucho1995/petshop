"""Celery task that runs all listeners for an emitted event.

This task is enqueued by ``dispatcher.emit()`` so listeners never run in the
web worker process.
"""
import logging

from app.celery_app import celery
from app.events.registry import get_listeners
from app.events.events import DomainEvent

logger = logging.getLogger(__name__)


@celery.task(bind=True, name="events.dispatch", max_retries=3, default_retry_delay=30, acks_late=True)
def dispatch_event_task(self, event_dict: dict):
    """Look up listeners for the event type and execute them in order."""
    event_type = event_dict.get("event_type")
    payload = event_dict.get("payload", {})
    listeners = get_listeners(event_type)

    if not listeners:
        logger.debug("No listeners registered for %s", event_type)
        return

    for listener in listeners:
        try:
            listener(payload)
        except Exception:
            logger.exception("Listener %s failed for event %s", listener.__name__, event_type)
            # Continue with remaining listeners even if one fails
