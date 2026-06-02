from app.extensions import db
from app.shared.base_model import BaseModel


class Inventory(BaseModel):
    __tablename__ = "inventory"

    variant_id = db.Column(db.String(36), db.ForeignKey("product_variants.id"), unique=True, nullable=False)
    quantity = db.Column(db.Integer, default=0, nullable=False)
    reserved = db.Column(db.Integer, default=0, nullable=False)
    low_stock_threshold = db.Column(db.Integer, default=5)

    variant = db.relationship("ProductVariant", back_populates="inventory")

    @property
    def available(self) -> int:
        return self.quantity - self.reserved

    @property
    def is_low_stock(self) -> bool:
        return self.available <= self.low_stock_threshold

    def reserve(self, qty: int) -> bool:
        if self.available >= qty:
            self.reserved += qty
            return True
        return False

    def release(self, qty: int) -> None:
        self.reserved = max(0, self.reserved - qty)

    def confirm_sale(self, qty: int) -> None:
        self.quantity -= qty
        self.reserved = max(0, self.reserved - qty)

    def __repr__(self):
        return f"<Inventory variant={self.variant_id} qty={self.quantity}>"


class InventoryLog(BaseModel):
    __tablename__ = "inventory_logs"

    variant_id = db.Column(db.String(36), db.ForeignKey("product_variants.id"), nullable=False)
    action = db.Column(db.String(50), nullable=False)  # restock, reserve, release, sale, adjustment
    quantity_change = db.Column(db.Integer, nullable=False)
    quantity_after = db.Column(db.Integer, nullable=False)
    reference_id = db.Column(db.String(36))  # order_id or other reference
    notes = db.Column(db.Text)

    def __repr__(self):
        return f"<InventoryLog {self.action} {self.quantity_change}>"
