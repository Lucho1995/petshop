from app.extensions import db
from app.carts.models import Cart, CartItem
from app.products.models import ProductVariant
from app.shared.errors import NotFoundError, AppError


class CartService:
    @staticmethod
    def get_or_create_cart(user_id: str) -> Cart:
        cart = Cart.query.filter_by(user_id=user_id).first()
        if not cart:
            cart = Cart(user_id=user_id)
            cart.save()
        return cart

    @staticmethod
    def add_item(user_id: str, variant_id: str, quantity: int) -> Cart:
        variant = ProductVariant.get_by_id(variant_id)
        if not variant:
            raise NotFoundError("Product variant not found")

        cart = CartService.get_or_create_cart(user_id)

        item = CartItem.query.filter_by(cart_id=cart.id, variant_id=variant_id).first()
        if item:
            item.quantity += quantity
        else:
            item = CartItem(cart_id=cart.id, variant_id=variant_id, quantity=quantity)
            db.session.add(item)

        db.session.commit()
        return cart

    @staticmethod
    def update_item(user_id: str, item_id: str, quantity: int) -> Cart:
        cart = CartService.get_or_create_cart(user_id)
        item = CartItem.query.filter_by(id=item_id, cart_id=cart.id).first()
        if not item:
            raise NotFoundError("Cart item not found")

        if quantity <= 0:
            db.session.delete(item)
        else:
            item.quantity = quantity

        db.session.commit()
        return cart

    @staticmethod
    def remove_item(user_id: str, item_id: str) -> Cart:
        cart = CartService.get_or_create_cart(user_id)
        item = CartItem.query.filter_by(id=item_id, cart_id=cart.id).first()
        if not item:
            raise NotFoundError("Cart item not found")

        db.session.delete(item)
        db.session.commit()
        return cart

    @staticmethod
    def clear_cart(user_id: str) -> Cart:
        cart = CartService.get_or_create_cart(user_id)
        CartItem.query.filter_by(cart_id=cart.id).delete()
        db.session.commit()
        return cart
