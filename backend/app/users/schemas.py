from marshmallow import fields, validate

from app.extensions import ma


class UserSchema(ma.Schema):
    id = fields.String(dump_only=True)
    email = fields.Email(dump_only=True)
    first_name = fields.String(validate=validate.Length(min=1, max=100))
    last_name = fields.String(validate=validate.Length(min=1, max=100))
    phone = fields.String(validate=validate.Length(max=30))
    avatar_url = fields.String(dump_only=True)
    role = fields.Method("get_role")
    is_active = fields.Boolean(dump_only=True)
    is_verified = fields.Boolean(dump_only=True)
    created_at = fields.DateTime(dump_only=True)

    def get_role(self, obj):
        return obj.role.name if obj.role else None


class AddressSchema(ma.Schema):
    id = fields.String(dump_only=True)
    label = fields.String(validate=validate.Length(max=50))
    street = fields.String(required=True, validate=validate.Length(max=255))
    number = fields.String(required=True, validate=validate.Length(max=20))
    floor = fields.String(validate=validate.Length(max=10))
    apartment = fields.String(validate=validate.Length(max=10))
    city = fields.String(required=True, validate=validate.Length(max=100))
    state = fields.String(required=True, validate=validate.Length(max=100))
    zip_code = fields.String(required=True, validate=validate.Length(max=20))
    country = fields.String(validate=validate.Length(max=100))
    is_default = fields.Boolean()


user_schema = UserSchema()
users_schema = UserSchema(many=True)
address_schema = AddressSchema()
addresses_schema = AddressSchema(many=True)
