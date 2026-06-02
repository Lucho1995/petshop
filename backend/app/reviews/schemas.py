from marshmallow import fields, validate

from app.extensions import ma


class ReviewSchema(ma.Schema):
    id = fields.String(dump_only=True)
    user_id = fields.String(dump_only=True)
    product_id = fields.String(required=True)
    order_id = fields.String()
    rating = fields.Integer(required=True, validate=validate.Range(min=1, max=5))
    title = fields.String(validate=validate.Length(max=200))
    comment = fields.String()
    is_verified_purchase = fields.Boolean(dump_only=True)
    reviewer_name = fields.Method("get_reviewer_name")
    created_at = fields.DateTime(dump_only=True)

    def get_reviewer_name(self, obj):
        return obj.user.first_name if obj.user else None


review_schema = ReviewSchema()
reviews_schema = ReviewSchema(many=True)
