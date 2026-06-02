from marshmallow import fields, validate

from app.extensions import ma


class CreatePaymentSchema(ma.Schema):
    order_id = fields.String(required=True)
    provider = fields.String(
        required=True,
        validate=validate.OneOf(["mercadopago", "stripe"]),
    )
    return_url = fields.String(required=True)


class PaymentSchema(ma.Schema):
    id = fields.String(dump_only=True)
    order_id = fields.String()
    provider = fields.String()
    external_id = fields.String()
    status = fields.String()
    amount = fields.Decimal(as_string=True)
    currency = fields.String()
    payment_method = fields.String()
    paid_at = fields.DateTime()
    created_at = fields.DateTime()


create_payment_schema = CreatePaymentSchema()
payment_schema = PaymentSchema()
