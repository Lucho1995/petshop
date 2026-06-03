from marshmallow import Schema, fields


class PaymentMethodSchema(Schema):
    id = fields.String(dump_only=True)
    code = fields.String()
    name = fields.String()
    description = fields.String()
    provider = fields.String()
    icon_url = fields.String()
    sort_order = fields.Integer()
    surcharge_percent = fields.Decimal(as_string=True)
    installments_available = fields.List(fields.Integer())


class ShippingMethodSchema(Schema):
    id = fields.String(dump_only=True)
    code = fields.String()
    name = fields.String()
    description = fields.String()
    carrier = fields.String()
    icon_url = fields.String()
    sort_order = fields.Integer()
    base_cost = fields.Decimal(as_string=True)
    free_shipping_threshold = fields.Decimal(as_string=True, allow_none=True)
    estimated_days_min = fields.Integer()
    estimated_days_max = fields.Integer()


class CheckoutSchema(Schema):
    id = fields.String(dump_only=True)
    status = fields.String(dump_only=True)
    shipping_address_id = fields.String(allow_none=True)
    shipping_method_id = fields.String(allow_none=True)
    payment_method_id = fields.String(allow_none=True)
    subtotal = fields.Decimal(as_string=True, dump_only=True)
    shipping_cost = fields.Decimal(as_string=True, dump_only=True)
    tax_amount = fields.Decimal(as_string=True, dump_only=True)
    discount_amount = fields.Decimal(as_string=True, dump_only=True)
    surcharge_amount = fields.Decimal(as_string=True, dump_only=True)
    total = fields.Decimal(as_string=True, dump_only=True)
    coupon_code = fields.String(allow_none=True)
    notes = fields.String(allow_none=True)
    shipping_method = fields.Nested(ShippingMethodSchema, dump_only=True)
    payment_method = fields.Nested(PaymentMethodSchema, dump_only=True)
    created_at = fields.DateTime(dump_only=True)


class UpdateCheckoutSchema(Schema):
    shipping_address_id = fields.String()
    shipping_method_id = fields.String()
    payment_method_id = fields.String()
    coupon_code = fields.String(allow_none=True)
    notes = fields.String(allow_none=True)
