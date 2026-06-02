import logging

from app.shipping.adapters.base import (
    ShippingAdapter,
    ShippingQuote,
    ShippingLabel,
    TrackingInfo,
)

logger = logging.getLogger(__name__)


class CorreoArgentinoAdapter(ShippingAdapter):
    def get_quote(self, origin_zip, destination_zip, weight_kg, dimensions=None):
        # TODO: Integrate with Correo Argentino API
        logger.info(f"CorreoAR: Getting quote {origin_zip} -> {destination_zip}")
        return [
            ShippingQuote(
                carrier="correo_argentino",
                service_name="Correo Argentino Clásico",
                cost=1200.0,
                estimated_days=7,
            ),
        ]

    def create_shipment(self, origin_address, destination_address, package, order_id):
        # TODO: Integrate with Correo Argentino API
        logger.info(f"CorreoAR: Creating shipment for order {order_id}")
        return ShippingLabel(tracking_number=f"CAR-{order_id[:8]}")

    def track(self, tracking_number):
        # TODO: Integrate with Correo Argentino tracking
        logger.info(f"CorreoAR: Tracking {tracking_number}")
        return TrackingInfo(status="in_transit")

    def cancel_shipment(self, tracking_number):
        logger.info(f"CorreoAR: Cancelling {tracking_number}")
        return True
