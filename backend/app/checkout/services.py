from decimal import Decimal

from app.extensions import db
from app.checkout.models import Checkout, PaymentMethod, ShippingMethod
from app.carts.models import Cart
from app.orders.models import Order, OrderItem
from app.inventory.services import InventoryService
from app.shared.errors import NotFoundError, AppError


class CheckoutService:
    TAX_RATE = Decimal("0.21")  # IVA Argentina

    @staticmethod
    def list_payment_methods() -> list:
        return PaymentMethod.query.filter_by(is_active=True).order_by(PaymentMethod.sort_order).all()

    @staticmethod
    def list_shipping_methods() -> list:
        return ShippingMethod.query.filter_by(is_active=True).order_by(ShippingMethod.sort_order).all()

    @staticmethod
    def create_checkout(user_id: str) -> Checkout:
        """Create or get active checkout session for user."""
        # Reuse existing active checkout
        checkout = Checkout.query.filter_by(user_id=user_id, status=Checkout.Status.ACTIVE).first()
        if checkout:
            CheckoutService._recalculate(checkout)
            return checkout

        # Calculate from cart
        cart = Cart.query.filter_by(user_id=user_id).first()
        if not cart or cart.items.count() == 0:
            raise AppError("Cart is empty")

        subtotal = Decimal("0")
        for item in cart.items.all():
            subtotal += item.variant.price * item.quantity

        tax = subtotal * CheckoutService.TAX_RATE

        checkout = Checkout(
            user_id=user_id,
            subtotal=subtotal,
            tax_amount=tax,
            total=subtotal + tax,
        )
        db.session.add(checkout)
        db.session.commit()
        return checkout

    @staticmethod
    def update_checkout(user_id: str, data: dict) -> Checkout:
        """Update checkout with selected options and recalculate totals."""
        checkout = Checkout.query.filter_by(user_id=user_id, status=Checkout.Status.ACTIVE).first()
        if not checkout:
            raise NotFoundError("No active checkout session")

        if "shipping_address_id" in data:
            checkout.shipping_address_id = data["shipping_address_id"]

        if "shipping_method_id" in data:
            checkout.shipping_method_id = data["shipping_method_id"]

        if "payment_method_id" in data:
            checkout.payment_method_id = data["payment_method_id"]

        if "coupon_code" in data:
            checkout.coupon_code = data["coupon_code"]

        if "notes" in data:
            checkout.notes = data["notes"]

        CheckoutService._recalculate(checkout)
        db.session.commit()
        return checkout

    @staticmethod
    def get_checkout(user_id: str) -> Checkout:
        checkout = Checkout.query.filter_by(user_id=user_id, status=Checkout.Status.ACTIVE).first()
        if not checkout:
            raise NotFoundError("No active checkout session")
        return checkout

    @staticmethod
    def complete_checkout(user_id: str) -> dict:
        """Convert checkout into an order and initiate payment."""
        checkout = Checkout.query.filter_by(user_id=user_id, status=Checkout.Status.ACTIVE).first()
        if not checkout:
            raise NotFoundError("No active checkout session")

        if not checkout.shipping_address_id:
            raise AppError("Shipping address is required")
        if not checkout.shipping_method_id:
            raise AppError("Shipping method is required")
        if not checkout.payment_method_id:
            raise AppError("Payment method is required")

        # Build order from cart
        cart = Cart.query.filter_by(user_id=user_id).first()
        if not cart or cart.items.count() == 0:
            raise AppError("Cart is empty")

        import random
        import string
        order_number = f"PS-{''.join(random.choices(string.digits, k=10))}"

        order = Order(
            user_id=user_id,
            order_number=order_number,
            subtotal=checkout.subtotal,
            tax_amount=checkout.tax_amount,
            shipping_cost=checkout.shipping_cost,
            discount_amount=checkout.discount_amount,
            total=checkout.total,
            shipping_address_id=checkout.shipping_address_id,
            notes=checkout.notes,
            coupon_code=checkout.coupon_code,
        )
        db.session.add(order)
        db.session.flush()

        # Create order items and reserve stock
        from app.carts.models import CartItem
        for cart_item in cart.items.all():
            variant = cart_item.variant
            item = OrderItem(
                order_id=order.id,
                variant_id=variant.id,
                product_name=variant.product.name,
                variant_name=variant.name,
                sku=variant.sku,
                unit_price=variant.price,
                quantity=cart_item.quantity,
                subtotal=variant.price * cart_item.quantity,
            )
            db.session.add(item)
            InventoryService.reserve_stock(variant.id, cart_item.quantity)

        # Clear cart
        CartItem.query.filter_by(cart_id=cart.id).delete()

        # Mark checkout completed
        checkout.status = Checkout.Status.COMPLETED
        checkout.order_id = order.id

        db.session.commit()

        # Return payment info
        payment_method = checkout.payment_method
        return {
            "order_id": order.id,
            "order_number": order.order_number,
            "total": float(order.total),
            "payment_provider": payment_method.provider if payment_method else None,
            "payment_method": payment_method.code if payment_method else None,
            "status": "created",
        }

    @staticmethod
    def _recalculate(checkout: Checkout) -> None:
        """Recalculate totals based on selected options."""
        # Re-get subtotal from cart
        cart = Cart.query.filter_by(user_id=checkout.user_id).first()
        if cart and cart.items.count() > 0:
            subtotal = Decimal("0")
            total_weight = 0.0
            for item in cart.items.all():
                subtotal += item.variant.price * item.quantity
                if item.variant.product.weight:
                    total_weight += item.variant.product.weight * item.quantity
            checkout.subtotal = subtotal
        else:
            subtotal = checkout.subtotal
            total_weight = 0.0

        # Shipping cost
        shipping_cost = Decimal("0")
        if checkout.shipping_method_id:
            method = ShippingMethod.get_by_id(checkout.shipping_method_id)
            if method:
                shipping_cost = Decimal(str(method.calculate_cost(float(subtotal), total_weight)))
        checkout.shipping_cost = shipping_cost

        # Surcharge from payment method
        surcharge = Decimal("0")
        if checkout.payment_method_id:
            pm = PaymentMethod.get_by_id(checkout.payment_method_id)
            if pm and pm.surcharge_percent:
                surcharge = subtotal * pm.surcharge_percent / Decimal("100")
        checkout.surcharge_amount = surcharge

        # Tax
        checkout.tax_amount = subtotal * CheckoutService.TAX_RATE

        # TODO: apply coupon discount
        checkout.discount_amount = Decimal("0")

        # Total
        checkout.total = subtotal + checkout.shipping_cost + checkout.tax_amount + surcharge - checkout.discount_amount
