import random
import string
from decimal import Decimal

from app.extensions import db
from app.orders.models import Order, OrderItem
from app.carts.models import Cart, CartItem
from app.inventory.services import InventoryService
from app.events.dispatcher import emit
from app.events.events import OrderCreatedEvent, OrderStatusChangedEvent
from app.shared.errors import NotFoundError, AppError


class OrderService:
    @staticmethod
    def create_order(user_id: str, data: dict) -> Order:
        cart = Cart.query.filter_by(user_id=user_id).first()
        if not cart or cart.items.count() == 0:
            raise AppError("Cart is empty")

        order_number = OrderService._generate_order_number()

        subtotal = Decimal("0")
        order_items = []

        for cart_item in cart.items.all():
            variant = cart_item.variant
            item_subtotal = variant.price * cart_item.quantity
            subtotal += item_subtotal

            order_items.append(OrderItem(
                variant_id=variant.id,
                product_name=variant.product.name,
                variant_name=variant.name,
                sku=variant.sku,
                unit_price=variant.price,
                quantity=cart_item.quantity,
                subtotal=item_subtotal,
            ))

            InventoryService.reserve_stock(variant.id, cart_item.quantity)

        tax_amount = subtotal * Decimal("0.21")  # IVA Argentina 21%
        shipping_cost = Decimal("0")  # calculated later by shipping module
        discount_amount = Decimal("0")  # calculated by promotions module
        total = subtotal + tax_amount + shipping_cost - discount_amount

        order = Order(
            user_id=user_id,
            order_number=order_number,
            subtotal=subtotal,
            tax_amount=tax_amount,
            shipping_cost=shipping_cost,
            discount_amount=discount_amount,
            total=total,
            shipping_address_id=data["shipping_address_id"],
            notes=data.get("notes"),
            coupon_code=data.get("coupon_code"),
        )
        db.session.add(order)
        db.session.flush()

        for item in order_items:
            item.order_id = order.id
            db.session.add(item)

        CartItem.query.filter_by(cart_id=cart.id).delete()
        db.session.commit()

        # Fire domain event so listeners handle side-effects async (email, push, etc.)
        emit(OrderCreatedEvent(
            order_id=order.id,
            user_id=user_id,
            order_number=order.order_number,
            total=float(order.total),
        ))

        return order

    @staticmethod
    def get_order(order_id: str, user_id: str = None) -> Order:
        query = Order.query.filter_by(id=order_id)
        if user_id:
            query = query.filter_by(user_id=user_id)
        order = query.first()
        if not order:
            raise NotFoundError("Order not found")
        return order

    @staticmethod
    def list_user_orders(user_id: str):
        return Order.query.filter_by(user_id=user_id).order_by(Order.created_at.desc())

    @staticmethod
    def cancel_order(order_id: str, user_id: str) -> Order:
        order = OrderService.get_order(order_id, user_id)
        if order.status not in (Order.Status.PENDING, Order.Status.CONFIRMED):
            raise AppError("Cannot cancel order in current status")
        OrderService.cancel_and_release(order)
        db.session.commit()
        return order

    @staticmethod
    def cancel_and_release(order: Order) -> bool:
        """Cancel a not-yet-shipped order and give its reserved stock back.

        Shared by customer cancellation, failed/expired payments and the unpaid
        order expiry task. Does not commit. Returns False if nothing was done.
        """
        if order.status not in (Order.Status.PENDING, Order.Status.CONFIRMED):
            return False
        for item in order.items:
            InventoryService.release_stock(item.variant_id, item.quantity, order.id)
        order.status = Order.Status.CANCELLED
        return True

    @staticmethod
    def update_status(order_id: str, status: str) -> Order:
        valid = {v for k, v in vars(Order.Status).items() if not k.startswith("_")}
        if status not in valid:
            raise AppError(f"Invalid status. Allowed: {', '.join(sorted(valid))}")

        order = Order.get_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found")
        old_status = order.status
        order.status = status

        if status == Order.Status.DELIVERED:
            for item in order.items:
                InventoryService.confirm_sale(item.variant_id, item.quantity, order.id)

        db.session.commit()

        emit(OrderStatusChangedEvent(
            order_id=order.id,
            user_id=order.user_id,
            order_number=order.order_number,
            old_status=old_status,
            new_status=order.status,
        ))
        return order

    @staticmethod
    def _generate_order_number() -> str:
        prefix = "PS"
        random_part = "".join(random.choices(string.digits, k=10))
        return f"{prefix}-{random_part}"
