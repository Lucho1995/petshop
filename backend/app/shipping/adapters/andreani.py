import logging

from app.shipping.adapters.base import (
    ShippingAdapter,
    ShippingQuote,
    ShippingLabel,
    TrackingInfo,
)

logger = logging.getLogger(__name__)


class AndreaniAdapter(ShippingAdapter):
    def get_quote(self, origin_zip, destination_zip, weight_kg, dimensions=None):
        # TODO: Integrate with Andreani API
        logger.info(f"Andreani: Getting quote {origin_zip} -> {destination_zip}")
        return [
            ShippingQuote(
                carrier="andreani",
                service_name="Andreani Estándar",
                cost=1800.0,
                estimated_days=4,
            ),
        ]

    def create_shipment(self, origin_address, destination_address, package, order_id):
        # TODO: Integrate with Andreani API
        logger.info(f"Andreani: Creating shipment for order {order_id}")
        return ShippingLabel(tracking_number=f"AND-{order_id[:8]}")

    def track(self, tracking_number):
        # TODO: Integrate with Andreani tracking
        logger.info(f"Andreani: Tracking {tracking_number}")
        return TrackingInfo(status="in_transit")

    def cancel_shipment(self, tracking_number):
        logger.info(f"Andreani: Cancelling {tracking_number}")
        return True
