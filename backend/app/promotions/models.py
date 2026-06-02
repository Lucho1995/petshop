from app.extensions import db
from app.shared.base_model import BaseModel


class Promotion(BaseModel):
    __tablename__ = "promotions"

    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    discount_type = db.Column(db.String(20), nullable=False)  # percentage, fixed
    discount_value = db.Column(db.Numeric(12, 2), nullable=False)
    min_purchase = db.Column(db.Numeric(12, 2), default=0)
    max_discount = db.Column(db.Numeric(12, 2))
    start_date = db.Column(db.DateTime(timezone=True), nullable=False)
    end_date = db.Column(db.DateTime(timezone=True), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    store_id = db.Column(db.String(36), db.ForeignKey("stores.id"), nullable=True)

    coupons = db.relationship("Coupon", back_populates="promotion", lazy="dynamic")

    def __repr__(self):
        return f"<Promotion {self.name}>"


class Coupon(BaseModel):
    __tablename__ = "coupons"

    code = db.Column(db.String(50), unique=True, nullable=False, index=True)
    promotion_id = db.Column(db.String(36), db.ForeignKey("promotions.id"), nullable=False)
    usage_limit = db.Column(db.Integer, default=0)  # 0 = unlimited
    times_used = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)

    promotion = db.relationship("Promotion", back_populates="coupons")

    @property
    def is_valid(self):
        if not self.is_active:
            return False
        if self.usage_limit > 0 and self.times_used >= self.usage_limit:
            return False
        return True

    def __repr__(self):
        return f"<Coupon {self.code}>"
