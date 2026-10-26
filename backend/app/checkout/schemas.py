from marshmallow import Schema, fields, validate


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
    applied_promotions = fields.List(fields.Dict(), dump_only=True)
    coupon_error = fields.Method("get_coupon_error", dump_only=True)
    notes = fields.String(allow_none=True)
    # One per shipment group (store / warehouse); content_hash and quoted_at are internal
    shipping_selections = fields.Method("get_selections", dump_only=True)
    shipping_method = fields.Nested(ShippingMethodSchema, dump_only=True)
    payment_method = fields.Nested(PaymentMethodSchema, dump_only=True)
    created_at = fields.DateTime(dump_only=True)


    def get_selections(self, obj):
        hidden = {"content_hash", "quoted_at"}
        return [{k: v for k, v in s.items() if k not in hidden} for s in obj.shipping_selections or []]

    def get_coupon_error(self, obj):
        # Set by CheckoutService._recalculate when the stored coupon stops applying
        return getattr(obj, "coupon_error", None)


class ShippingSelectionInputSchema(Schema):
    quote_token = fields.String(required=True, validate=validate.Length(max=4000))
    branch_token = fields.String(allow_none=True, validate=validate.Length(max=4000))


class UpdateCheckoutSchema(Schema):
    shipping_address_id = fields.String()
    shipping_method_id = fields.String()  # legacy: one method for the whole order
    shipping_selections = fields.List(fields.Nested(ShippingSelectionInputSchema), validate=validate.Length(max=20))
    payment_method_id = fields.String()
    coupon_code = fields.String(allow_none=True, validate=validate.Length(max=50))
    notes = fields.String(allow_none=True)
