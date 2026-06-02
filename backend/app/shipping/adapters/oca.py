import logging

from app.shipping.adapters.base import (
    ShippingAdapter,
    ShippingQuote,
    ShippingLabel,
    TrackingInfo,
)

logger = logging.getLogger(__name__)


class OCAAdapter(ShippingAdapter):
    def get_quote(self, origin_zip, destination_zip, weight_kg, dimensions=None):
        # TODO: Integrate with OCA e-Pak API
        logger.info(f"OCA: Getting quote {origin_zip} -> {destination_zip}")
        return [
            ShippingQuote(
                carrier="oca",
                service_name="OCA Estándar",
                cost=1500.0,
                estimated_days=5,
            ),
            ShippingQuote(
                carrier="oca",
                service_name="OCA Express",
                cost=2500.0,
                estimated_days=2,
            ),
        ]

    def create_shipment(self, origin_address, destination_address, package, order_id):
        # TODO: Integrate with OCA API for label generation
        logger.info(f"OCA: Creating shipment for order {order_id}")
        return ShippingLabel(tracking_number=f"OCA-{order_id[:8]}")

    def track(self, tracking_number):
        # TODO: Integrate with OCA tracking API
        logger.info(f"OCA: Tracking {tracking_number}")
        return TrackingInfo(status="in_transit")

    def cancel_shipment(self, tracking_number):
        # TODO: Integrate with OCA cancellation
        logger.info(f"OCA: Cancelling {tracking_number}")
        return True
