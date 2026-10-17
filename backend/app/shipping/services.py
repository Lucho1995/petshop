from app.extensions import db
from app.shipping.models import Shipment
from app.shipping.adapters import get_adapter
from app.orders.models import Order
from app.auth.models import Address
from app.shared.errors import NotFoundError, AppError, ForbiddenError


def _sells_in_order(order: Order, user_id: str) -> bool:
    """Whether the user owns the store of at least one item in the order."""
    return any(
        item.variant.product.store.seller.user_id == user_id
        for item in order.items
    )


def _check_order_access(order: Order, user_id: str, is_admin: bool) -> None:
    """Buyer, a seller in the order, or an admin may see its shipment."""
    if is_admin or order.user_id == user_id or _sells_in_order(order, user_id):
        return
    # Same response as a missing record so IDs can't be probed
    raise NotFoundError("Shipment not found")


class ShippingService:
    @staticmethod
    def get_quotes(origin_zip: str, destination_zip: str, weight_kg: float) -> list:
        carriers = ["oca", "andreani", "correo_argentino"]
        all_quotes = []
        for carrier_name in carriers:
            adapter = get_adapter(carrier_name)
            quotes = adapter.get_quote(origin_zip, destination_zip, weight_kg)
            all_quotes.extend(quotes)
        return sorted(all_quotes, key=lambda q: q.cost)

    @staticmethod
    def create_shipment(order_id: str, carrier: str, user_id: str, is_admin: bool = False) -> Shipment:
        order = Order.get_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found")
        if not is_admin and not _sells_in_order(order, user_id):
            raise ForbiddenError("Not your order")

        if order.shipment:
            raise AppError("Shipment already exists for this order")

        address = order.shipping_address
        if not address:
            raise AppError("No shipping address on order")

        adapter = get_adapter(carrier)
        label = adapter.create_shipment(
            origin_address={},  # TODO: get seller address
            destination_address={
                "street": address.street,
                "number": address.number,
                "city": address.city,
                "state": address.state,
                "zip_code": address.zip_code,
            },
            package={"weight_kg": 1.0},  # TODO: calculate from order items
            order_id=order.id,
        )

        shipment = Shipment(
            order_id=order.id,
            carrier=carrier,
            tracking_number=label.tracking_number,
        )
        shipment.save()

        order.status = Order.Status.SHIPPED
        db.session.commit()

        return shipment

    @staticmethod
    def track_shipment(shipment_id: str, user_id: str, is_admin: bool = False) -> dict:
        shipment = Shipment.get_by_id(shipment_id)
        if not shipment:
            raise NotFoundError("Shipment not found")
        _check_order_access(shipment.order, user_id, is_admin)

        adapter = get_adapter(shipment.carrier)
        info = adapter.track(shipment.tracking_number)

        shipment.status = info.status
        db.session.commit()

        return {
            "shipment_id": shipment.id,
            "tracking_number": shipment.tracking_number,
            "status": info.status,
            "location": info.location,
            "events": info.events,
        }

    @staticmethod
    def get_shipment_by_order(order_id: str, user_id: str, is_admin: bool = False) -> Shipment:
        shipment = Shipment.query.filter_by(order_id=order_id).first()
        if not shipment:
            raise NotFoundError("Shipment not found")
        _check_order_access(shipment.order, user_id, is_admin)
        return shipment
