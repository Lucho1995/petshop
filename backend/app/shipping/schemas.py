from marshmallow import fields, validate

from app.extensions import ma


class ShippingQuoteRequestSchema(ma.Schema):
    origin_zip = fields.String(required=True)
    destination_zip = fields.String(required=True)
    weight_kg = fields.Float(required=True)


class ShippingQuoteSchema(ma.Schema):
    carrier = fields.String()
    service_name = fields.String()
    cost = fields.Float()
    currency = fields.String()
    estimated_days = fields.Integer()


class CreateShipmentSchema(ma.Schema):
    order_id = fields.String(required=True)
    carrier = fields.String(
        required=True,
        validate=validate.OneOf(["oca", "andreani", "correo_argentino"]),
    )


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


quote_request_schema = ShippingQuoteRequestSchema()
quote_schema = ShippingQuoteSchema(many=True)
create_shipment_schema = CreateShipmentSchema()
shipment_schema = ShipmentSchema()
