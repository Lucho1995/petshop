from decimal import Decimal

from app.extensions import db
from app.checkout.models import Checkout, PaymentMethod, ShippingMethod
from app.auth.models import Address
from app.carts.models import Cart
from app.orders.models import Order, OrderItem
from app.inventory.services import InventoryService
from app.shared.errors import AppError, ConflictError, NotFoundError
from app.promotions.services import CouponError, PromotionService


class CheckoutService:
    TAX_RATE = Decimal("0.21")  # IVA Argentina

    @staticmethod
    def _shipment_groups(user_id: str) -> dict:
        """Current cart split into shipment groups (per store, or one warehouse group)."""
        from app.shipping.quotes import CartLine, fulfillment

        cart = Cart.query.filter_by(user_id=user_id).first()
        lines = [CartLine(i.variant, i.quantity) for i in cart.items.all()] if cart else []
        return {g.key: g for g in fulfillment().groups(lines)}

    @staticmethod
    def _apply_shipping_selections(checkout: Checkout, entries: list[dict]) -> None:
        from app.shipping.quotes import resolve_selection

        if not checkout.shipping_address:
            raise AppError("Choose the shipping address first")
        groups = CheckoutService._shipment_groups(checkout.user_id)
        chosen = {s["group_key"]: s for s in (checkout.shipping_selections or [])}
        for entry in entries:
            selection = resolve_selection(entry, groups, checkout.shipping_address.zip_code)
            chosen[selection["group_key"]] = selection
        # Keep only groups that still exist, in a stable order
        checkout.shipping_selections = [chosen[k] for k in groups if k in chosen]
        checkout.shipping_method_id = None  # per-group selections replace the legacy single method

    @staticmethod
    def list_payment_methods() -> list:
        return PaymentMethod.query.filter_by(is_active=True).order_by(PaymentMethod.sort_order).all()

    @staticmethod
    def list_shipping_methods() -> list:
        return ShippingMethod.query.filter_by(is_active=True).order_by(ShippingMethod.sort_order).all()

    @staticmethod
    def _check_selection(user_id: str, address_id=None, shipping_method_id=None, payment_method_id=None) -> None:
        """Reject ids the user can't use: someone else's address or a disabled method.

        Without this a client could ship to (and read back) another user's address,
        or pick a deactivated, cheaper shipping/payment method.
        """
        if address_id and not Address.query.filter_by(id=address_id, user_id=user_id).first():
            raise AppError("Invalid shipping address")
        if shipping_method_id and not ShippingMethod.query.filter_by(id=shipping_method_id, is_active=True).first():
            raise AppError("Shipping method not available")
        if payment_method_id and not PaymentMethod.query.filter_by(id=payment_method_id, is_active=True).first():
            raise AppError("Payment method not available")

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

        CheckoutService._check_selection(
            user_id,
            address_id=data.get("shipping_address_id"),
            shipping_method_id=data.get("shipping_method_id"),
            payment_method_id=data.get("payment_method_id"),
        )

        if "shipping_address_id" in data and data["shipping_address_id"] != checkout.shipping_address_id:
            checkout.shipping_address_id = data["shipping_address_id"]
            checkout.shipping_selections = []  # quotes were for the previous destination
            db.session.flush()
            db.session.refresh(checkout)

        if "shipping_method_id" in data:
            checkout.shipping_method_id = data["shipping_method_id"]
            checkout.shipping_selections = []

        if data.get("shipping_selections"):
            CheckoutService._apply_shipping_selections(checkout, data["shipping_selections"])

        if "payment_method_id" in data:
            checkout.payment_method_id = data["payment_method_id"]

        new_coupon = None
        if "coupon_code" in data:
            new_coupon = (data["coupon_code"] or "").strip().upper() or None
            checkout.coupon_code = new_coupon

        if "notes" in data:
            checkout.notes = data["notes"]

        CheckoutService._recalculate(checkout)
        if new_coupon and checkout.coupon_error:
            # Keep the other changes but drop a coupon that can't be used,
            # then tell the customer why
            reason = checkout.coupon_error
            checkout.coupon_code = None
            CheckoutService._recalculate(checkout)
            db.session.commit()
            raise CouponError(reason)
        db.session.commit()
        return checkout

    @staticmethod
    def get_checkout(user_id: str) -> Checkout:
        checkout = Checkout.query.filter_by(user_id=user_id, status=Checkout.Status.ACTIVE).first()
        if not checkout:
            raise NotFoundError("No active checkout session")
        # The cart may have changed since the last update: refresh totals/promotions
        CheckoutService._recalculate(checkout)
        db.session.commit()
        return checkout

    @staticmethod
    def complete_checkout(user_id: str) -> dict:
        """Convert checkout into an order and initiate payment."""
        checkout = Checkout.query.filter_by(user_id=user_id, status=Checkout.Status.ACTIVE).first()
        if not checkout:
            raise NotFoundError("No active checkout session")

        if not checkout.shipping_address_id:
            raise AppError("Shipping address is required")
        if not checkout.payment_method_id:
            raise AppError("Payment method is required")
        if checkout.shipping_selections:
            CheckoutService._confirm_shipping_selections(checkout)
        elif not checkout.shipping_method_id:
            raise AppError("Shipping method is required")
        # Re-check: a method may have been disabled (or the address deleted) since it was chosen
        CheckoutService._check_selection(
            user_id,
            address_id=checkout.shipping_address_id,
            shipping_method_id=checkout.shipping_method_id,
            payment_method_id=checkout.payment_method_id,
        )

        # Build order from cart
        cart = Cart.query.filter_by(user_id=user_id).first()
        if not cart or cart.items.count() == 0:
            raise AppError("Cart is empty")

        # Prices, stock-driven totals and promotions may have changed since the
        # customer last saw the summary: recompute before charging.
        evaluation = CheckoutService._recalculate(checkout)
        if checkout.coupon_code and checkout.coupon_error:
            raise CouponError(checkout.coupon_error)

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
            applied_promotions=checkout.applied_promotions or [],
            payment_method_id=checkout.payment_method_id,
            surcharge_amount=checkout.surcharge_amount,
            shipping_breakdown=checkout.shipping_selections or [],
        )
        db.session.add(order)
        db.session.flush()

        # Count promotion/coupon uses with the order (limits re-checked under lock)
        PromotionService.record_redemptions(order, user_id, evaluation)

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
    def _confirm_shipping_selections(checkout: Checkout) -> None:
        """Every group needs an option; quotes older than the TTL are refreshed and,
        if the price moved, the customer reviews it before paying."""
        from app.shipping.quotes import _ttl, destination_from_address, requote, selection_age_seconds

        groups = CheckoutService._shipment_groups(checkout.user_id)
        chosen = {s["group_key"]: s for s in checkout.shipping_selections or []}
        missing = [g.label for k, g in groups.items() if k not in chosen or chosen[k]["content_hash"] != g.content_hash]
        if missing:
            raise AppError(f"Choose shipping for: {', '.join(missing)}", 422, {"shipping": missing})
        destination = destination_from_address(checkout.shipping_address)
        changed = False
        refreshed = []
        for key, group in groups.items():
            sel = chosen[key]
            if selection_age_seconds(sel) > _ttl():
                fresh = requote(sel, group, destination)
                if not fresh:
                    raise ConflictError(f"The shipping option for {group.label} is no longer available")
                changed = changed or Decimal(fresh["price"]) != Decimal(sel["price"])
                sel = fresh
            refreshed.append(sel)
        checkout.shipping_selections = refreshed
        if changed:
            CheckoutService._recalculate(checkout)
            db.session.commit()
            raise ConflictError("Shipping prices changed: review the new total and confirm again")

    @staticmethod
    def _recalculate(checkout: Checkout):
        """Recalculate totals based on selected options."""
        # Re-get subtotal from cart
        cart = Cart.query.filter_by(user_id=checkout.user_id).first()
        lines = PromotionService.lines_from_cart(cart) if cart else []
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

        # Shipping cost: per-group selections (current flow) or one legacy method
        shipping_cost = Decimal("0")
        if checkout.shipping_selections:
            groups = CheckoutService._shipment_groups(checkout.user_id)
            # A selection is only valid for the exact items it was quoted for
            valid = [s for s in checkout.shipping_selections
                     if s["group_key"] in groups and groups[s["group_key"]].content_hash == s["content_hash"]]
            if len(valid) != len(checkout.shipping_selections):
                checkout.shipping_selections = valid
            shipping_cost = sum((Decimal(s["price"]) for s in valid), Decimal("0"))
        elif checkout.shipping_method_id:
            method = ShippingMethod.get_by_id(checkout.shipping_method_id)
            if method:
                shipping_cost = Decimal(str(method.calculate_cost(float(subtotal), total_weight)))
        checkout.shipping_cost = shipping_cost

        # Promotions and coupon
        evaluation, coupon_error = PromotionService.evaluate_cart(
            checkout.user_id, lines, shipping_cost, checkout.coupon_code
        )
        checkout.coupon_error = coupon_error  # transient, exposed by the schema
        checkout.applied_promotions = [r.to_dict() for r in evaluation.applied]
        checkout.discount_amount = evaluation.total_discount
        discounted = subtotal - evaluation.items_discount

        # Surcharge from payment method (on what the customer actually pays for items)
        surcharge = Decimal("0")
        if checkout.payment_method_id:
            pm = PaymentMethod.get_by_id(checkout.payment_method_id)
            if pm and pm.surcharge_percent:
                surcharge = discounted * pm.surcharge_percent / Decimal("100")
        checkout.surcharge_amount = surcharge

        # Tax on the discounted items
        checkout.tax_amount = discounted * CheckoutService.TAX_RATE

        # Total
        checkout.total = (
            discounted
            + checkout.shipping_cost
            - evaluation.shipping_discount
            + checkout.tax_amount
            + surcharge
        )
        return evaluation
