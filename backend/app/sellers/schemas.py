from marshmallow import fields, validate

from app.extensions import ma


class SellerSchema(ma.Schema):
    id = fields.String(dump_only=True)
    user_id = fields.String(dump_only=True)
    business_name = fields.String(required=True, validate=validate.Length(min=2, max=200))
    tax_id = fields.String(required=True, validate=validate.Length(min=5, max=50))
    description = fields.String()
    logo_url = fields.String(dump_only=True)
    is_approved = fields.Boolean(dump_only=True)
    rating = fields.Float(dump_only=True)
    total_sales = fields.Integer(dump_only=True)
    created_at = fields.DateTime(dump_only=True)


seller_schema = SellerSchema()
sellers_schema = SellerSchema(many=True)
