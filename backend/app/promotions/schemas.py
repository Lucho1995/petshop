from marshmallow import fields, validate

from app.extensions import ma


class PromotionSchema(ma.Schema):
    id = fields.String(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(max=200))
    description = fields.String()
    discount_type = fields.String(required=True, validate=validate.OneOf(["percentage", "fixed"]))
    discount_value = fields.Decimal(required=True, as_string=True, validate=validate.Range(min=0, min_inclusive=False))
    min_purchase = fields.Decimal(as_string=True, validate=validate.Range(min=0))
    max_discount = fields.Decimal(as_string=True, allow_none=True)
    start_date = fields.DateTime(required=True)
    end_date = fields.DateTime(required=True)
    is_active = fields.Boolean()
    store_id = fields.String()


class CouponSchema(ma.Schema):
    id = fields.String(dump_only=True)
    code = fields.String(required=True, validate=validate.Length(max=50))
    promotion_id = fields.String(required=True)
    usage_limit = fields.Integer(validate=validate.Range(min=0))
    times_used = fields.Integer(dump_only=True)
    is_active = fields.Boolean()
    is_valid = fields.Boolean(dump_only=True)


promotion_schema = PromotionSchema()
promotions_schema = PromotionSchema(many=True)
coupon_schema = CouponSchema()
