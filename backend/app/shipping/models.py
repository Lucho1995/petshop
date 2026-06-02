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
