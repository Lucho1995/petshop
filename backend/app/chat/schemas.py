from marshmallow import fields, validate

from app.extensions import ma


class MessageSchema(ma.Schema):
    id = fields.String(dump_only=True)
    conversation_id = fields.String(dump_only=True)
    sender_id = fields.String(dump_only=True)
    sender_name = fields.Method("get_sender_name")
    text = fields.String(required=True, validate=validate.Length(min=1, max=2000))
    is_read = fields.Boolean(dump_only=True)
    created_at = fields.DateTime(dump_only=True)

    def get_sender_name(self, obj):
        return obj.sender.full_name if obj.sender else None


class ConversationSchema(ma.Schema):
    id = fields.String(dump_only=True)
    buyer_id = fields.String(dump_only=True)
    seller_id = fields.String(required=True)
    product_id = fields.String()
    subject = fields.String(validate=validate.Length(max=200))
    is_active = fields.Boolean(dump_only=True)
    last_message = fields.Method("get_last_message")
    created_at = fields.DateTime(dump_only=True)

    def get_last_message(self, obj):
        msg = obj.messages.order_by(None).all()
        if msg:
            last = msg[-1]
            return {"text": last.text, "sender_id": last.sender_id, "created_at": str(last.created_at)}
        return None


class StartConversationSchema(ma.Schema):
    seller_id = fields.String(required=True)
    product_id = fields.String()
    subject = fields.String()
    message = fields.String(required=True, validate=validate.Length(min=1, max=2000))


conversation_schema = ConversationSchema()
conversations_schema = ConversationSchema(many=True)
message_schema = MessageSchema()
messages_schema = MessageSchema(many=True)
message_input_schema = MessageSchema(only=("text",))
start_conversation_schema = StartConversationSchema()
