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
