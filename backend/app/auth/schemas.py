from marshmallow import fields, validate

from app.extensions import ma


class RegisterSchema(ma.Schema):
    email = fields.Email(required=True)
    password = fields.String(
        required=True,
        validate=validate.Length(min=8, max=128),
        load_only=True,
    )
    first_name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    last_name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    phone = fields.String(validate=validate.Length(max=30))


class LoginSchema(ma.Schema):
    email = fields.Email(required=True)
    password = fields.String(required=True, load_only=True)


class TokenSchema(ma.Schema):
    access_token = fields.String()
    refresh_token = fields.String()
    user = fields.Dict()


class ChangePasswordSchema(ma.Schema):
    current_password = fields.String(required=True, load_only=True)
    new_password = fields.String(
        required=True,
        validate=validate.Length(min=8, max=128),
        load_only=True,
    )


register_schema = RegisterSchema()
login_schema = LoginSchema()
token_schema = TokenSchema()
change_password_schema = ChangePasswordSchema()
