from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Optional
from datetime import datetime


@dataclass
class ShippingQuote:
    carrier: str
    service_name: str
    cost: float
    currency: str = "ARS"
    estimated_days: int = 0
    metadata: dict = field(default_factory=dict)


@dataclass
class ShippingLabel:
    tracking_number: str
    label_url: Optional[str] = None
    metadata: dict = field(default_factory=dict)


@dataclass
class TrackingInfo:
    status: str
    location: Optional[str] = None
    timestamp: Optional[datetime] = None
    events: list = field(default_factory=list)


class ShippingAdapter(ABC):
    @abstractmethod
    def get_quote(
        self,
        origin_zip: str,
        destination_zip: str,
        weight_kg: float,
        dimensions: dict = None,
    ) -> list[ShippingQuote]:
        pass

    @abstractmethod
    def create_shipment(
        self,
        origin_address: dict,
        destination_address: dict,
        package: dict,
        order_id: str,
    ) -> ShippingLabel:
        pass

    @abstractmethod
    def track(self, tracking_number: str) -> TrackingInfo:
        pass

    @abstractmethod
    def cancel_shipment(self, tracking_number: str) -> bool:
        pass
