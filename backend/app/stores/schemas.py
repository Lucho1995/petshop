from marshmallow import fields, validate

from app.extensions import ma


class StoreSchema(ma.Schema):
    id = fields.String(dump_only=True)
    seller_id = fields.String(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=2, max=200))
    slug = fields.String(dump_only=True)
    description = fields.String()
    logo_url = fields.String(dump_only=True)
    banner_url = fields.String(dump_only=True)
    is_active = fields.Boolean(dump_only=True)
    has_physical_store = fields.Boolean()
    address = fields.String()
    latitude = fields.Float()
    longitude = fields.Float()
    created_at = fields.DateTime(dump_only=True)


store_schema = StoreSchema()
stores_schema = StoreSchema(many=True)
