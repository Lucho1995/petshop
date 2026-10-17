from marshmallow import fields, validate

from app.extensions import ma


class AnswerSchema(ma.Schema):
    id = fields.String(dump_only=True)
    question_id = fields.String(required=True)
    text = fields.String(required=True, validate=validate.Length(min=1, max=2000))
    responder_name = fields.Method("get_responder_name")
    created_at = fields.DateTime(dump_only=True)

    def get_responder_name(self, obj):
        return obj.user.full_name if obj.user else None


class QuestionSchema(ma.Schema):
    id = fields.String(dump_only=True)
    user_id = fields.String(dump_only=True)
    product_id = fields.String(required=True)
    text = fields.String(required=True, validate=validate.Length(min=5, max=1000))
    is_public = fields.Boolean()
    asker_name = fields.Method("get_asker_name")
    answer = fields.Nested(AnswerSchema, dump_only=True)
    created_at = fields.DateTime(dump_only=True)

    def get_asker_name(self, obj):
        return obj.user.first_name if obj.user else None


question_schema = QuestionSchema()
questions_schema = QuestionSchema(many=True)
answer_schema = AnswerSchema()
answer_input_schema = AnswerSchema(only=("text",))
