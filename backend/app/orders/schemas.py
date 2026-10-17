from marshmallow import fields, validate

from app.extensions import ma


class OrderItemSchema(ma.Schema):
    id = fields.String(dump_only=True)
    variant_id = fields.String()
    product_name = fields.String(dump_only=True)
    variant_name = fields.String(dump_only=True)
    sku = fields.String(dump_only=True)
    unit_price = fields.Decimal(as_string=True, dump_only=True)
    quantity = fields.Integer(dump_only=True)
    subtotal = fields.Decimal(as_string=True, dump_only=True)


class OrderSchema(ma.Schema):
    id = fields.String(dump_only=True)
    order_number = fields.String(dump_only=True)
    status = fields.String(dump_only=True)
    subtotal = fields.Decimal(as_string=True, dump_only=True)
    tax_amount = fields.Decimal(as_string=True, dump_only=True)
    shipping_cost = fields.Decimal(as_string=True, dump_only=True)
    discount_amount = fields.Decimal(as_string=True, dump_only=True)
    total = fields.Decimal(as_string=True, dump_only=True)
    currency = fields.String(dump_only=True)
    notes = fields.String(validate=validate.Length(max=1000))
    coupon_code = fields.String(validate=validate.Length(max=50))
    items = fields.Nested(OrderItemSchema, many=True, dump_only=True)
    created_at = fields.DateTime(dump_only=True)


class CreateOrderSchema(ma.Schema):
    shipping_address_id = fields.String(required=True)
    notes = fields.String()
    coupon_code = fields.String()


order_schema = OrderSchema()
orders_schema = OrderSchema(many=True)
create_order_schema = CreateOrderSchema()
