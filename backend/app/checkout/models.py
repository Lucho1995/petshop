from app.extensions import db
from app.shared.base_model import BaseModel


class PaymentMethod(BaseModel):
    """Available payment methods that customers can choose during checkout."""
    __tablename__ = "payment_methods"

    code = db.Column(db.String(50), unique=True, nullable=False)  # mercadopago, stripe, transfer, cash
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.String(300))
    provider = db.Column(db.String(50), nullable=False)  # mercadopago, stripe, manual
    icon_url = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    sort_order = db.Column(db.Integer, default=0)
    min_amount = db.Column(db.Numeric(12, 2), default=0)
    max_amount = db.Column(db.Numeric(12, 2), nullable=True)
    surcharge_percent = db.Column(db.Numeric(5, 2), default=0)  # e.g., 5.00 = 5% surcharge
    installments_available = db.Column(db.JSON, default=list)  # [1, 3, 6, 12]
    config = db.Column(db.JSON, default=dict)  # provider-specific config

    def __repr__(self):
        return f"<PaymentMethod {self.code}>"


class ShippingMethod(BaseModel):
    """Available shipping methods/carriers with pricing rules."""
    __tablename__ = "shipping_methods"

    code = db.Column(db.String(50), unique=True, nullable=False)  # standard, express, pickup, same_day
    name = db.Column(db.String(100), nullable=False)
    description = db.Column(db.String(300))
    carrier = db.Column(db.String(50), nullable=False)  # oca, andreani, correo_argentino, own
    icon_url = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    sort_order = db.Column(db.Integer, default=0)
    base_cost = db.Column(db.Numeric(12, 2), default=0, nullable=False)
    free_shipping_threshold = db.Column(db.Numeric(12, 2), nullable=True)  # Free above this amount
    estimated_days_min = db.Column(db.Integer, default=1)
    estimated_days_max = db.Column(db.Integer, default=5)
    max_weight_kg = db.Column(db.Float, nullable=True)
    zones = db.Column(db.JSON, default=list)  # list of zip code ranges or states
    config = db.Column(db.JSON, default=dict)

    def calculate_cost(self, subtotal: float, weight_kg: float = 0) -> float:
        """Calculate shipping cost based on rules."""
        if self.free_shipping_threshold and subtotal >= float(self.free_shipping_threshold):
            return 0.0
        return float(self.base_cost)

    def __repr__(self):
        return f"<ShippingMethod {self.code}>"


class Checkout(BaseModel):
    """Checkout session tracking the customer's checkout progress."""
    __tablename__ = "checkouts"

    class Status:
        ACTIVE = "active"
        COMPLETED = "completed"
        ABANDONED = "abandoned"
        EXPIRED = "expired"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    status = db.Column(db.String(30), default=Status.ACTIVE, nullable=False)

    # Selected options
    shipping_address_id = db.Column(db.String(36), db.ForeignKey("addresses.id"), nullable=True)
    shipping_method_id = db.Column(db.String(36), db.ForeignKey("shipping_methods.id"), nullable=True)
    payment_method_id = db.Column(db.String(36), db.ForeignKey("payment_methods.id"), nullable=True)

    # Calculated totals
    subtotal = db.Column(db.Numeric(12, 2), default=0)
    shipping_cost = db.Column(db.Numeric(12, 2), default=0)
    tax_amount = db.Column(db.Numeric(12, 2), default=0)
    discount_amount = db.Column(db.Numeric(12, 2), default=0)
    surcharge_amount = db.Column(db.Numeric(12, 2), default=0)
    total = db.Column(db.Numeric(12, 2), default=0)

    coupon_code = db.Column(db.String(50), nullable=True)
    notes = db.Column(db.Text, nullable=True)

    # Result
    order_id = db.Column(db.String(36), db.ForeignKey("orders.id"), nullable=True)

    # Relationships
    user = db.relationship("User", backref="checkouts")
    shipping_address = db.relationship("Address")
    shipping_method = db.relationship("ShippingMethod")
    payment_method = db.relationship("PaymentMethod")
    order = db.relationship("Order")

    def __repr__(self):
        return f"<Checkout user={self.user_id} status={self.status}>"
