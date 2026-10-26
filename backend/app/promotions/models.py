from app.extensions import db
from app.shared.base_model import BaseModel


class Promotion(BaseModel):
    """A discount rule. Applied automatically or only through a coupon.

    Kind-specific fields:
      percentage     discount_value = % off the eligible items
      fixed          discount_value = amount off the eligible items
      free_shipping  shipping cost becomes 0
      buy_x_pay_y    buy_quantity = X, pay_quantity = Y (3x2, 2x1...); cheapest units free
      nth_unit       buy_quantity = N, discount_value = % off every Nth unit (2da al 50%)
      volume         tiers = [{"min_quantity": 3, "percent": 10}, ...] by eligible units
    """

    __tablename__ = "promotions"

    class Kind:
        PERCENTAGE = "percentage"
        FIXED = "fixed"
        FREE_SHIPPING = "free_shipping"
        BUY_X_PAY_Y = "buy_x_pay_y"
        NTH_UNIT = "nth_unit"
        VOLUME = "volume"

    KINDS = ("percentage", "fixed", "free_shipping", "buy_x_pay_y", "nth_unit", "volume")

    class Scope:
        ALL = "all"
        PRODUCTS = "products"
        CATEGORIES = "categories"
        PET_TYPES = "pet_types"
        STORES = "stores"

    SCOPES = ("all", "products", "categories", "pet_types", "stores")

    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    discount_type = db.Column(db.String(20), nullable=False)  # one of KINDS
    discount_value = db.Column(db.Numeric(12, 2), nullable=False, default=0)
    buy_quantity = db.Column(db.Integer)
    pay_quantity = db.Column(db.Integer)
    tiers = db.Column(db.JSON, default=list)
    same_product_only = db.Column(db.Boolean, default=False, nullable=False)

    applies_to = db.Column(db.String(20), default=Scope.ALL, nullable=False)
    target_ids = db.Column(db.JSON, default=list)  # ids or pet type codes, per applies_to

    min_purchase = db.Column(db.Numeric(12, 2), default=0)
    min_quantity = db.Column(db.Integer, default=0, nullable=False)
    max_discount = db.Column(db.Numeric(12, 2))
    first_purchase_only = db.Column(db.Boolean, default=False, nullable=False)

    start_date = db.Column(db.DateTime(timezone=True), nullable=False)
    end_date = db.Column(db.DateTime(timezone=True), nullable=False)
    is_active = db.Column(db.Boolean, default=True)

    requires_coupon = db.Column(db.Boolean, default=False, nullable=False)
    stackable = db.Column(db.Boolean, default=False, nullable=False)
    priority = db.Column(db.Integer, default=0, nullable=False)
    usage_limit = db.Column(db.Integer, default=0, nullable=False)  # 0 = unlimited
    per_user_limit = db.Column(db.Integer, default=0, nullable=False)  # 0 = unlimited

    store_id = db.Column(db.String(36), db.ForeignKey("stores.id"), nullable=True)

    coupons = db.relationship("Coupon", back_populates="promotion", lazy="dynamic")
    redemptions = db.relationship("PromotionRedemption", back_populates="promotion", lazy="dynamic")

    def __repr__(self):
        return f"<Promotion {self.name}>"


class Coupon(BaseModel):
    __tablename__ = "coupons"

    code = db.Column(db.String(50), unique=True, nullable=False, index=True)
    promotion_id = db.Column(db.String(36), db.ForeignKey("promotions.id"), nullable=False)
    usage_limit = db.Column(db.Integer, default=0)  # 0 = unlimited
    per_user_limit = db.Column(db.Integer, default=1, nullable=False)  # 0 = unlimited
    times_used = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    is_public = db.Column(db.Boolean, default=False, nullable=False)  # shown in every wallet
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=True, index=True)  # personal coupon
    expires_at = db.Column(db.DateTime(timezone=True))

    promotion = db.relationship("Promotion", back_populates="coupons")
    user = db.relationship("User")

    @property
    def is_valid(self):
        if not self.is_active:
            return False
        if self.usage_limit and self.times_used >= self.usage_limit:
            return False
        return True

    def __repr__(self):
        return f"<Coupon {self.code}>"


class PromotionRedemption(BaseModel):
    """One use of a promotion (and its coupon, if any) in an order."""

    __tablename__ = "promotion_redemptions"

    promotion_id = db.Column(db.String(36), db.ForeignKey("promotions.id"), nullable=False, index=True)
    coupon_id = db.Column(db.String(36), db.ForeignKey("coupons.id"), nullable=True, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    order_id = db.Column(db.String(36), db.ForeignKey("orders.id"), nullable=False, index=True)
    amount = db.Column(db.Numeric(12, 2), nullable=False)

    promotion = db.relationship("Promotion", back_populates="redemptions")
    coupon = db.relationship("Coupon")
    user = db.relationship("User")
    order = db.relationship("Order")
