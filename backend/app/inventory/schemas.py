from marshmallow import fields, validate

from app.extensions import ma


class InventorySchema(ma.Schema):
    id = fields.String(dump_only=True)
    variant_id = fields.String(required=True)
    quantity = fields.Integer()
    reserved = fields.Integer(dump_only=True)
    available = fields.Integer(dump_only=True)
    low_stock_threshold = fields.Integer()
    is_low_stock = fields.Boolean(dump_only=True)


class StockUpdateSchema(ma.Schema):
    quantity = fields.Integer(required=True, validate=validate.Range(min=0, max=1_000_000))
    notes = fields.String(validate=validate.Length(max=500))


inventory_schema = InventorySchema()
inventories_schema = InventorySchema(many=True)
stock_update_schema = StockUpdateSchema()
