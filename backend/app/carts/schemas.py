from marshmallow import fields, validate

from app.extensions import ma


class CartItemInputSchema(ma.Schema):
    variant_id = fields.String(required=True)
    quantity = fields.Integer(required=True, validate=validate.Range(min=1, max=99))


class CartItemSchema(ma.Schema):
    id = fields.String(dump_only=True)
    variant_id = fields.String()
    product_name = fields.Method("get_product_name")
    variant_name = fields.Method("get_variant_name")
    sku = fields.Method("get_sku")
    price = fields.Method("get_price")
    quantity = fields.Integer()
    subtotal = fields.Float(dump_only=True)

    def get_product_name(self, obj):
        return obj.variant.product.name if obj.variant else None

    def get_variant_name(self, obj):
        return obj.variant.name if obj.variant else None

    def get_sku(self, obj):
        return obj.variant.sku if obj.variant else None

    def get_price(self, obj):
        return str(obj.variant.price) if obj.variant else None


class CartSchema(ma.Schema):
    id = fields.String(dump_only=True)
    items = fields.Nested(CartItemSchema, many=True)
    total = fields.Float(dump_only=True)
    item_count = fields.Integer(dump_only=True)


cart_item_input_schema = CartItemInputSchema()
cart_schema = CartSchema()
