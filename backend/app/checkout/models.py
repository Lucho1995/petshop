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
    # Payment gateway account (credentials) used to charge with this method
    account_id = db.Column(db.String(36), db.ForeignKey("payment_gateway_accounts.id"), index=True)
    account = db.relationship("PaymentGatewayAccount")

    def __repr__(self):
        return f"<PaymentMethod {self.code}>"


class ShippingMethod(BaseModel):
    """A shipping option the customer can pick (e.g. "Andreani a domicilio").

    ``provider`` is the carrier that prices it (see app/shipping/carriers):
    a shipping company that quotes through its API, or an internal rule
    (``flat_rate``: configurable estimated price + zone surcharges;
    ``store_pickup``: free pickup at the store). ``base_cost`` is always the
    configurable estimate, also used when a carrier can't be reached.
    """
    __tablename__ = "shipping_methods"

    DELIVERY_TYPES = ("home", "branch", "store")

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
    zones = db.Column(db.JSON, default=list)  # surcharges: [{name, states, zip_prefixes, extra_cost}]
    config = db.Column(db.JSON, default=dict)
    provider = db.Column(db.String(50), default="flat_rate", nullable=False)
    account_id = db.Column(db.String(36), db.ForeignKey("carrier_accounts.id"), index=True)  # platform contract
    delivery_type = db.Column(db.String(10), default="home", nullable=False)  # home | branch | store
    service_code = db.Column(db.String(50))  # carrier service/contract within the provider
    markup_percent = db.Column(db.Numeric(5, 2), default=0, nullable=False)
    markup_fixed = db.Column(db.Numeric(12, 2), default=0, nullable=False)
    round_to = db.Column(db.Integer, default=0, nullable=False)  # round the final price up to a multiple (0 = no)
    zones_only = db.Column(db.Boolean, default=False, nullable=False)  # only ships to the listed zones

    def calculate_cost(self, subtotal: float, weight_kg: float = 0) -> float:
        """Calculate shipping cost based on rules."""
        if self.free_shipping_threshold and subtotal >= float(self.free_shipping_threshold):
            return 0.0
        return float(self.base_cost)

    def __repr__(self):
        return f"<ShippingMethod {self.code}>"


class StoreShippingMethod(BaseModel):
    """Which shipping methods a store works with, optionally with its own contract."""
    __tablename__ = "store_shipping_methods"
    __table_args__ = (db.UniqueConstraint("store_id", "shipping_method_id", name="uq_store_shipping_method"),)

    store_id = db.Column(db.String(36), db.ForeignKey("stores.id", ondelete="CASCADE"), nullable=False, index=True)
    shipping_method_id = db.Column(db.String(36), db.ForeignKey("shipping_methods.id", ondelete="CASCADE"), nullable=False)
    # The store's own credentials for the carrier; NULL = use the platform connection
    account_id = db.Column(db.String(36), db.ForeignKey("carrier_accounts.id"))
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    method = db.relationship("ShippingMethod")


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
    applied_promotions = db.Column(db.JSON, default=list)  # breakdown shown to the customer
    # One chosen option per shipment group (store or warehouse), from signed quotes
    shipping_selections = db.Column(db.JSON, default=list)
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
