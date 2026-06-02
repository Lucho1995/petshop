from app.extensions import db
from app.shared.base_model import BaseModel


class Cart(BaseModel):
    __tablename__ = "carts"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), unique=True, nullable=False)

    items = db.relationship("CartItem", back_populates="cart", lazy="dynamic", cascade="all, delete-orphan")

    @property
    def total(self):
        return sum(item.subtotal for item in self.items)

    @property
    def item_count(self):
        return sum(item.quantity for item in self.items)

    def __repr__(self):
        return f"<Cart user={self.user_id}>"


class CartItem(BaseModel):
    __tablename__ = "cart_items"

    cart_id = db.Column(db.String(36), db.ForeignKey("carts.id"), nullable=False)
    variant_id = db.Column(db.String(36), db.ForeignKey("product_variants.id"), nullable=False)
    quantity = db.Column(db.Integer, default=1, nullable=False)

    cart = db.relationship("Cart", back_populates="items")
    variant = db.relationship("ProductVariant")

    @property
    def subtotal(self):
        return float(self.variant.price) * self.quantity

    __table_args__ = (
        db.UniqueConstraint("cart_id", "variant_id", name="uq_cart_variant"),
    )

    def __repr__(self):
        return f"<CartItem variant={self.variant_id} qty={self.quantity}>"
