"""Domain events emitted by services.

Events are lightweight dataclasses describing "something happened".
They are serialised as dicts so they can cross the Celery boundary.
"""
from dataclasses import dataclass, asdict
from datetime import datetime
from typing import Any


class DomainEvent:
    """Base class for all domain events."""

    event_type: str = ""

    def to_dict(self) -> dict[str, Any]:
        return {
            "event_type": self.event_type,
            "payload": asdict(self),
            "timestamp": datetime.utcnow().isoformat(),
        }


@dataclass
class OrderCreatedEvent(DomainEvent):
    event_type = "order.created"
    order_id: str
    user_id: str
    order_number: str
    total: float


@dataclass
class OrderStatusChangedEvent(DomainEvent):
    event_type = "order.status_changed"
    order_id: str
    user_id: str
    order_number: str
    old_status: str
    new_status: str


@dataclass
class UserRegisteredEvent(DomainEvent):
    event_type = "user.registered"
    user_id: str
    email: str
    first_name: str
