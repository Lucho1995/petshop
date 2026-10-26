from app.extensions import db
from app.shared.base_model import BaseModel


class Payment(BaseModel):
    __tablename__ = "payments"

    class Status:
        PENDING = "pending"
        PROCESSING = "processing"
        COMPLETED = "completed"
        FAILED = "failed"
        REFUNDED = "refunded"
        CANCELLED = "cancelled"

    order_id = db.Column(db.String(36), db.ForeignKey("orders.id"), unique=True, nullable=False)
    provider = db.Column(db.String(50), nullable=False)  # mercadopago, stripe
    external_id = db.Column(db.String(255))
    status = db.Column(db.String(30), default=Status.PENDING, nullable=False)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    currency = db.Column(db.String(3), default="ARS")
    payment_method = db.Column(db.String(50))  # credit_card, debit_card, transfer
    metadata_json = db.Column(db.JSON, default=dict)
    paid_at = db.Column(db.DateTime(timezone=True))
    refunded_at = db.Column(db.DateTime(timezone=True))

    order = db.relationship("Order", back_populates="payment")

    def __repr__(self):
        return f"<Payment {self.provider} order={self.order_id} status={self.status}>"


class PaymentEvent(BaseModel):
    """Every provider notification received: audit trail and idempotency.

    The unique (provider, event_id) pair makes a re-delivered webhook a no-op.
    """

    __tablename__ = "payment_events"
    __table_args__ = (db.UniqueConstraint("provider", "event_id", name="uq_payment_events_provider_event"),)

    provider = db.Column(db.String(50), nullable=False)
    event_id = db.Column(db.String(255), nullable=False)
    external_id = db.Column(db.String(255), index=True)
    status = db.Column(db.String(30))
    outcome = db.Column(db.String(50))  # applied, duplicate, ignored, amount_mismatch, unknown_payment
    payload = db.Column(db.JSON, default=dict)


class PaymentGatewayAccount(BaseModel):
    """A connection to a payment gateway: one merchant account with its credentials.

    ``store_id`` NULL = the platform's account; otherwise a store's own account
    (for marketplace split payments later on).
    """

    __tablename__ = "payment_gateway_accounts"

    ENVIRONMENTS = ("sandbox", "production")

    gateway = db.Column(db.String(50), nullable=False, index=True)  # key in the gateway registry
    name = db.Column(db.String(120), nullable=False)
    environment = db.Column(db.String(20), default="sandbox", nullable=False)
    store_id = db.Column(db.String(36), db.ForeignKey("stores.id"), index=True)
    settings = db.Column(db.JSON, default=dict)
    credentials_encrypted = db.Column(db.LargeBinary)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_check_at = db.Column(db.DateTime(timezone=True))
    last_check_ok = db.Column(db.Boolean)
    last_error = db.Column(db.String(500))
    updated_by = db.Column(db.String(36), db.ForeignKey("users.id"))

    store = db.relationship("Store")
