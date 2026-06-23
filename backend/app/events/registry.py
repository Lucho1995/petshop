"""Listener registry — keeps a mapping event_type -> list of callables.

Listeners are registered with the ``@listen_for`` decorator.
They receive a single argument: the event object.
"""
import logging
from typing import Callable

logger = logging.getLogger(__name__)

# event_type -> list[callable]
_listeners: dict[str, list[Callable]] = {}


def listen_for(event_type: str):
    """Decorator to register a listener for a given event type."""
    def decorator(func: Callable) -> Callable:
        _listeners.setdefault(event_type, []).append(func)
        logger.debug("Registered listener %s for event %s", func.__name__, event_type)
        return func

    return decorator


def get_listeners(event_type: str) -> list[Callable]:
    return _listeners.get(event_type, [])
