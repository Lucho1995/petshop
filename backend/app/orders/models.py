from app.extensions import db
from app.shared.base_model import BaseModel


class Order(BaseModel):
    __tablename__ = "orders"

    class Status:
        PENDING = "pending"
        CONFIRMED = "confirmed"
        PROCESSING = "processing"
        SHIPPED = "shipped"
        DELIVERED = "delivered"
        CANCELLED = "cancelled"
        REFUNDED = "refunded"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    order_number = db.Column(db.String(30), unique=True, nullable=False, index=True)
    status = db.Column(db.String(30), default=Status.PENDING, nullable=False)
    subtotal = db.Column(db.Numeric(12, 2), nullable=False)
    tax_amount = db.Column(db.Numeric(12, 2), default=0)
    shipping_cost = db.Column(db.Numeric(12, 2), default=0)
    discount_amount = db.Column(db.Numeric(12, 2), default=0)
    total = db.Column(db.Numeric(12, 2), nullable=False)
    currency = db.Column(db.String(3), default="ARS")

    shipping_address_id = db.Column(db.String(36), db.ForeignKey("addresses.id"))
    notes = db.Column(db.Text)
    coupon_code = db.Column(db.String(50))
    applied_promotions = db.Column(db.JSON, default=list)
    payment_method_id = db.Column(db.String(36), db.ForeignKey("payment_methods.id"))
    surcharge_amount = db.Column(db.Numeric(12, 2), default=0)
    # Per-group shipping chosen at checkout (store/warehouse, method, price, branch...)
    shipping_breakdown = db.Column(db.JSON, default=list)

    user = db.relationship("User", backref="orders")
    shipping_address = db.relationship("Address")
    payment_method = db.relationship("PaymentMethod")
    items = db.relationship("OrderItem", back_populates="order", lazy="dynamic", cascade="all, delete-orphan")
    payment = db.relationship("Payment", back_populates="order", uselist=False)
    shipment = db.relationship("Shipment", back_populates="order", uselist=False)

    def __repr__(self):
        return f"<Order {self.order_number}>"


class OrderItem(BaseModel):
    __tablename__ = "order_items"

    order_id = db.Column(db.String(36), db.ForeignKey("orders.id"), nullable=False)
    variant_id = db.Column(db.String(36), db.ForeignKey("product_variants.id"), nullable=False)
    product_name = db.Column(db.String(300), nullable=False)
    variant_name = db.Column(db.String(200), nullable=False)
    sku = db.Column(db.String(100), nullable=False)
    unit_price = db.Column(db.Numeric(12, 2), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    subtotal = db.Column(db.Numeric(12, 2), nullable=False)

    order = db.relationship("Order", back_populates="items")
    variant = db.relationship("ProductVariant")

    def __repr__(self):
        return f"<OrderItem {self.sku} x{self.quantity}>"
