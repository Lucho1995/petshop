from datetime import timezone

from marshmallow import ValidationError, fields, validate, validates_schema

from app.extensions import ma
from app.promotions.models import Promotion

PET_TYPES = ("dog", "cat", "bird", "fish", "rabbit", "rodent", "reptile", "other")


class UTCDateTime(fields.AwareDateTime):
    """Requires an offset on input; always serialises with one."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


class TierSchema(ma.Schema):
    min_quantity = fields.Integer(required=True, validate=validate.Range(min=2, max=1000))
    percent = fields.Float(required=True, validate=validate.Range(min=0.01, max=100))


class PromotionSchema(ma.Schema):
    id = fields.String(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=2, max=200))
    description = fields.String(allow_none=True, validate=validate.Length(max=2000))
    discount_type = fields.String(required=True, validate=validate.OneOf(Promotion.KINDS))
    discount_value = fields.Decimal(load_default=0, as_string=True, validate=validate.Range(min=0, max=10_000_000))
    buy_quantity = fields.Integer(allow_none=True, validate=validate.Range(min=2, max=100))
    pay_quantity = fields.Integer(allow_none=True, validate=validate.Range(min=1, max=99))
    tiers = fields.List(fields.Nested(TierSchema), load_default=list, validate=validate.Length(max=10))
    same_product_only = fields.Boolean(load_default=False)

    applies_to = fields.String(load_default="all", validate=validate.OneOf(Promotion.SCOPES))
    target_ids = fields.List(fields.String(validate=validate.Length(max=36)), load_default=list, validate=validate.Length(max=500))

    min_purchase = fields.Decimal(load_default=0, as_string=True, validate=validate.Range(min=0))
    min_quantity = fields.Integer(load_default=0, validate=validate.Range(min=0, max=1000))
    max_discount = fields.Decimal(allow_none=True, as_string=True, validate=validate.Range(min=0))
    first_purchase_only = fields.Boolean(load_default=False)

    start_date = UTCDateTime(required=True)
    end_date = UTCDateTime(required=True)
    is_active = fields.Boolean(load_default=True)

    requires_coupon = fields.Boolean(load_default=False)
    stackable = fields.Boolean(load_default=False)
    priority = fields.Integer(load_default=0, validate=validate.Range(min=0, max=100))
    usage_limit = fields.Integer(load_default=0, validate=validate.Range(min=0))
    per_user_limit = fields.Integer(load_default=0, validate=validate.Range(min=0))

    store_id = fields.String(allow_none=True, validate=validate.Length(max=36))
    created_at = UTCDateTime(dump_only=True)

    @validates_schema
    def check_kind(self, data, partial=False, **kwargs):
        kind = data.get("discount_type")
        value = data.get("discount_value")
        if kind in ("percentage", "nth_unit") and value is not None and not (0 < value <= 100):
            raise ValidationError("Percentage must be between 0 and 100", "discount_value")
        if kind == "fixed" and value is not None and value <= 0:
            raise ValidationError("Amount must be greater than 0", "discount_value")
        if kind == "buy_x_pay_y":
            x, y = data.get("buy_quantity"), data.get("pay_quantity")
            if not x or not y or y >= x:
                raise ValidationError("Pay quantity must be lower than buy quantity (e.g. 3x2)", "pay_quantity")
        if kind == "nth_unit" and not data.get("buy_quantity"):
            raise ValidationError("Choose which unit gets the discount", "buy_quantity")
        if kind == "volume":
            tiers = data.get("tiers") or []
            if not tiers:
                raise ValidationError("Add at least one quantity tier", "tiers")
            qtys = [t["min_quantity"] for t in tiers]
            if len(qtys) != len(set(qtys)):
                raise ValidationError("Tiers must have different quantities", "tiers")

        scope = data.get("applies_to")
        targets = data.get("target_ids")
        if scope and scope != "all" and targets is not None and not targets:
            raise ValidationError("Select at least one item for this scope", "target_ids")
        if scope == "pet_types" and targets and any(t not in PET_TYPES for t in targets):
            raise ValidationError("Invalid pet type", "target_ids")

        start, end = data.get("start_date"), data.get("end_date")
        if start and end and end <= start:
            raise ValidationError("End date must be after start date", "end_date")


class AdminPromotionSchema(PromotionSchema):
    stats = fields.Method("get_stats")

    def get_stats(self, obj):
        from app.promotions.services import PromotionService

        return PromotionService.stats(obj)


class CouponSchema(ma.Schema):
    id = fields.String(dump_only=True)
    code = fields.String(dump_only=True)
    promotion_id = fields.String(dump_only=True)
    usage_limit = fields.Integer()
    per_user_limit = fields.Integer()
    times_used = fields.Integer(dump_only=True)
    is_active = fields.Boolean()
    is_public = fields.Boolean()
    user_email = fields.Method("get_user_email")
    expires_at = UTCDateTime(allow_none=True)
    created_at = UTCDateTime(dump_only=True)

    def get_user_email(self, obj):
        return obj.user.email if obj.user else None


class CreateCouponsSchema(ma.Schema):
    code = fields.String(allow_none=True, validate=validate.Regexp(r"^[A-Za-z0-9_-]{3,50}$", error="Use 3-50 letters, numbers, - or _"))
    prefix = fields.String(load_default="", validate=validate.Regexp(r"^[A-Za-z0-9]{0,12}$"))
    quantity = fields.Integer(load_default=1, validate=validate.Range(min=1, max=500))
    usage_limit = fields.Integer(load_default=0, validate=validate.Range(min=0))
    per_user_limit = fields.Integer(load_default=1, validate=validate.Range(min=0))
    is_public = fields.Boolean(load_default=False)
    user_email = fields.Email(allow_none=True)
    expires_at = UTCDateTime(allow_none=True)


class UpdateCouponSchema(ma.Schema):
    is_active = fields.Boolean()
    usage_limit = fields.Integer(validate=validate.Range(min=0))
    per_user_limit = fields.Integer(validate=validate.Range(min=0))
    is_public = fields.Boolean()
    expires_at = UTCDateTime(allow_none=True)


class LegacyCouponSchema(ma.Schema):
    """Seller endpoint: one fixed code for one of their promotions."""

    code = fields.String(required=True, validate=validate.Regexp(r"^[A-Za-z0-9_-]{3,50}$"))
    promotion_id = fields.String(required=True)
    usage_limit = fields.Integer(load_default=0, validate=validate.Range(min=0))


class RedemptionSchema(ma.Schema):
    id = fields.String()
    amount = fields.Decimal(as_string=True)
    created_at = UTCDateTime()
    coupon_code = fields.Method("get_code")
    user_email = fields.Method("get_email")
    order_number = fields.Method("get_order")

    def get_code(self, obj):
        return obj.coupon.code if obj.coupon else None

    def get_email(self, obj):
        return obj.user.email if obj.user else None

    def get_order(self, obj):
        return obj.order.order_number if obj.order else None


promotion_schema = PromotionSchema()
promotions_schema = PromotionSchema(many=True)
admin_promotion_schema = AdminPromotionSchema()
admin_promotions_schema = AdminPromotionSchema(many=True)
coupon_schema = CouponSchema()
coupons_schema = CouponSchema(many=True)
create_coupons_schema = CreateCouponsSchema()
update_coupon_schema = UpdateCouponSchema()
legacy_coupon_schema = LegacyCouponSchema()
redemptions_schema = RedemptionSchema(many=True)
