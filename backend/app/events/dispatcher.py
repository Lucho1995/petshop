"""Event dispatcher — serialises events and runs listeners asynchronously via Celery.

Usage in services::

    from app.events.dispatcher import emit
    from app.events.events import OrderCreatedEvent

    emit(OrderCreatedEvent(order_id=..., user_id=..., ...))

The event is pushed onto the Celery queue so the web request never blocks.
Each registered listener runs in the worker process with Flask app context.
"""
import logging

from app.events.events import DomainEvent
from app.events.tasks import dispatch_event_task

logger = logging.getLogger(__name__)


def emit(event: DomainEvent) -> None:
    """Enqueue an event so all registered listeners execute asynchronously."""
    event_dict = event.to_dict()
    logger.info("Emitting event %s for order %s", event.event_type, getattr(event, "order_id", "n/a"))
    dispatch_event_task.delay(event_dict)
