from app.extensions import db
from app.shipping.carriers.registry import get_carrier_class
from app.shipping.models import Shipment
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
    def quote(data: dict, user_id: str | None) -> dict:
        """Resolve destination and lines from the request, then run the quote engine."""
        from app.carts.models import Cart
        from app.products.models import ProductVariant
        from app.shipping.carriers.base import Place
        from app.shipping.places import province_from_cpa
        from app.shipping.quotes import CartLine, destination_from_address, fulfillment, quote_groups

        if data.get("address_id"):
            if not user_id:
                raise AppError("Login required to use a saved address", 401)
            address = Address.query.filter_by(id=data["address_id"], user_id=user_id).first()
            if not address:
                raise NotFoundError("Address not found")
            destination = destination_from_address(address)
        elif data.get("postal_code"):
            pc = data["postal_code"].upper()
            destination = Place(pc, data.get("province") or province_from_cpa(pc))
        else:
            raise AppError("A postal code or an address is required", 422, {"postal_code": ["Required"]})

        if data.get("use_cart"):
            if not user_id:
                raise AppError("Login required to quote your cart", 401)
            cart = Cart.query.filter_by(user_id=user_id).first()
            lines = [CartLine(i.variant, i.quantity) for i in cart.items.all()] if cart else []
        else:
            lines = []
            for item in data.get("items") or []:
                variant = db.session.get(ProductVariant, item["variant_id"])
                if not variant or not variant.product.is_active:
                    raise NotFoundError("Product not found")
                lines.append(CartLine(variant, item["quantity"]))
        if not lines:
            raise AppError("Nothing to quote", 422)

        groups = fulfillment().groups(lines)
        return {
            "destination": {"postal_code": destination.postal_code, "province": destination.province},
            "groups": quote_groups(groups, destination),
        }

    @staticmethod
    def create_shipment(order_id: str, carrier: str, user_id: str, is_admin: bool = False,
                        tracking_number: str | None = None) -> Shipment:
        """Register that an order was dispatched.

        Label generation through the carrier's API (capability "label") comes in
        a later phase; for now the seller enters the tracking number by hand.
        """
        order = Order.get_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found")
        if not is_admin and not _sells_in_order(order, user_id):
            raise ForbiddenError("Not your order")
        if order.shipment:
            raise AppError("Shipment already exists for this order")
        if not order.shipping_address:
            raise AppError("No shipping address on order")
        try:
            get_carrier_class(carrier)
        except KeyError:
            raise AppError("Unknown carrier", 422, {"carrier": ["Unknown carrier"]})

        shipment = Shipment(order_id=order.id, carrier=carrier, tracking_number=(tracking_number or "").strip() or None)
        db.session.add(shipment)
        order.status = Order.Status.SHIPPED
        db.session.commit()
        return shipment

    @staticmethod
    def track_shipment(shipment_id: str, user_id: str, is_admin: bool = False) -> dict:
        """Current shipment status. Live tracking from the carrier's API (capability
        "tracking") comes in a later phase; until then it's the stored status."""
        shipment = Shipment.get_by_id(shipment_id)
        if not shipment:
            raise NotFoundError("Shipment not found")
        _check_order_access(shipment.order, user_id, is_admin)
        return {
            "shipment_id": shipment.id,
            "tracking_number": shipment.tracking_number,
            "status": shipment.status,
            "location": None,
            "events": [],
        }

    @staticmethod
    def get_shipment_by_order(order_id: str, user_id: str, is_admin: bool = False) -> Shipment:
        shipment = Shipment.query.filter_by(order_id=order_id).first()
        if not shipment:
            raise NotFoundError("Shipment not found")
        _check_order_access(shipment.order, user_id, is_admin)
        return shipment
