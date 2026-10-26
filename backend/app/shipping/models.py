from app.extensions import db
from app.shared.base_model import BaseModel


class Shipment(BaseModel):
    __tablename__ = "shipments"

    class Status:
        PENDING = "pending"
        PICKED_UP = "picked_up"
        IN_TRANSIT = "in_transit"
        OUT_FOR_DELIVERY = "out_for_delivery"
        DELIVERED = "delivered"
        RETURNED = "returned"

    order_id = db.Column(db.String(36), db.ForeignKey("orders.id"), unique=True, nullable=False)
    carrier = db.Column(db.String(50), nullable=False)  # oca, andreani, correo_argentino
    tracking_number = db.Column(db.String(100))
    status = db.Column(db.String(30), default=Status.PENDING, nullable=False)
    estimated_delivery = db.Column(db.DateTime(timezone=True))
    shipped_at = db.Column(db.DateTime(timezone=True))
    delivered_at = db.Column(db.DateTime(timezone=True))
    cost = db.Column(db.Numeric(12, 2), default=0)
    metadata_json = db.Column(db.JSON, default=dict)

    order = db.relationship("Order", back_populates="shipment")

    def __repr__(self):
        return f"<Shipment {self.carrier} tracking={self.tracking_number}>"


class CarrierAccount(BaseModel):
    """A connection to a shipping company: one contract with its credentials.

    ``store_id`` NULL = platform contract (any store may use it); otherwise the
    store's own agreement with the carrier.
    """

    __tablename__ = "carrier_accounts"

    ENVIRONMENTS = ("sandbox", "production")

    carrier = db.Column(db.String(50), nullable=False, index=True)  # key in the carrier registry
    name = db.Column(db.String(120), nullable=False)
    environment = db.Column(db.String(20), default="sandbox", nullable=False)
    store_id = db.Column(db.String(36), db.ForeignKey("stores.id"), index=True)
    settings = db.Column(db.JSON, default=dict)                 # non-secret configuration
    credentials_encrypted = db.Column(db.LargeBinary)           # Fernet blob, never serialized
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_check_at = db.Column(db.DateTime(timezone=True))
    last_check_ok = db.Column(db.Boolean)
    last_error = db.Column(db.String(500))
    updated_by = db.Column(db.String(36), db.ForeignKey("users.id"))

    store = db.relationship("Store")
