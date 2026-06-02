from marshmallow import fields

from app.extensions import ma


class NotificationSchema(ma.Schema):
    id = fields.String(dump_only=True)
    type = fields.String()
    title = fields.String()
    message = fields.String()
    is_read = fields.Boolean()
    reference_type = fields.String()
    reference_id = fields.String()
    created_at = fields.DateTime(dump_only=True)


notification_schema = NotificationSchema()
notifications_schema = NotificationSchema(many=True)
