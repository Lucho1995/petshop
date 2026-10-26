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
    image_url = fields.Method("get_image_url")

    def get_image_url(self, obj):
        product = obj.variant.product if obj.variant else None
        if not product:
            return None
        images = list(product.images)
        primary = next((i for i in images if i.is_primary), images[0] if images else None)
        return primary.url if primary else None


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
    applied_promotions = fields.List(fields.Dict(), dump_only=True)
    shipping_address = fields.Method("get_shipping_address")
    shipping_method = fields.Method("get_shipping_method")
    payment = fields.Method("get_payment")

    @staticmethod
    def _checkout(obj):
        from app.checkout.models import Checkout

        return Checkout.query.filter_by(order_id=obj.id).first()

    def get_shipping_address(self, obj):
        a = obj.shipping_address
        if not a:
            return None
        return {
            "street": a.street,
            "number": a.number,
            "floor": a.floor,
            "apartment": a.apartment,
            "city": a.city,
            "state": a.state,
            "zip_code": a.zip_code,
        }

    def get_shipping_method(self, obj):
        checkout = self._checkout(obj)
        sm = checkout.shipping_method if checkout else None
        if not sm:
            return None
        return {
            "name": sm.name,
            "estimated_days_min": sm.estimated_days_min,
            "estimated_days_max": sm.estimated_days_max,
        }

    def get_payment(self, obj):
        checkout = self._checkout(obj)
        pm = checkout.payment_method if checkout else None
        return {
            "method": pm.name if pm else None,
            "code": pm.code if pm else None,
            "provider": (obj.payment.provider if obj.payment else (pm.provider if pm else None)),
            "status": obj.payment.status if obj.payment else None,
        }


class CreateOrderSchema(ma.Schema):
    shipping_address_id = fields.String(required=True)
    notes = fields.String()
    coupon_code = fields.String()


order_schema = OrderSchema()
orders_schema = OrderSchema(many=True)
create_order_schema = CreateOrderSchema()
