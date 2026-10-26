from marshmallow import fields, validate

from app.extensions import ma


class QuoteItemSchema(ma.Schema):
    variant_id = fields.String(required=True, validate=validate.Length(max=36))
    quantity = fields.Integer(load_default=1, validate=validate.Range(min=1, max=99))


class QuoteRequestSchema(ma.Schema):
    """Either a destination (postal code + province) or one of my addresses;
    either explicit items (product page) or my cart."""

    postal_code = fields.String(validate=validate.Regexp(r"^[A-Za-z]?\d{4}[A-Za-z]{0,3}$"))
    province = fields.String(allow_none=True, validate=validate.Length(max=100))
    address_id = fields.String(validate=validate.Length(max=36))
    items = fields.List(fields.Nested(QuoteItemSchema), validate=validate.Length(min=1, max=50))
    use_cart = fields.Boolean(load_default=False)


class CreateShipmentSchema(ma.Schema):
    order_id = fields.String(required=True)
    carrier = fields.String(required=True, validate=validate.Length(min=1, max=50))  # key in the carrier registry
    tracking_number = fields.String(allow_none=True, validate=validate.Length(max=100))


class ShipmentSchema(ma.Schema):
    id = fields.String(dump_only=True)
    order_id = fields.String()
    carrier = fields.String()
    tracking_number = fields.String()
    status = fields.String()
    estimated_delivery = fields.DateTime()
    shipped_at = fields.DateTime()
    delivered_at = fields.DateTime()
    cost = fields.Decimal(as_string=True)
    created_at = fields.DateTime()


quote_request_schema = QuoteRequestSchema()
create_shipment_schema = CreateShipmentSchema()
shipment_schema = ShipmentSchema()
