"""Admin: payment gateways (catalog) and their connections (merchant accounts)."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from marshmallow import fields, validate

from app.extensions import limiter, ma
from app.shared.decorators import admin_required
from app.payments.accounts import PaymentGatewayAccountService
from app.payments.gateways.registry import gateway_catalog
from app.payments.models import PaymentGatewayAccount

gateways_admin_bp = Blueprint("gateways_admin", __name__)


class GatewayAccountSchema(ma.Schema):
    id = fields.String()
    gateway = fields.String()
    name = fields.String()
    environment = fields.String()
    store_id = fields.String()
    store_name = fields.Method("get_store_name")
    settings = fields.Dict()
    secrets = fields.Method("get_secrets")  # masked, never the real value
    is_active = fields.Boolean()
    last_check_at = fields.DateTime()
    last_check_ok = fields.Boolean(allow_none=True)
    last_error = fields.String()
    updated_at = fields.DateTime()

    def get_store_name(self, obj):
        return obj.store.name if obj.store else None

    def get_secrets(self, obj):
        return PaymentGatewayAccountService.masked_secrets(obj)


class GatewayAccountInputSchema(ma.Schema):
    gateway = fields.String(required=True, validate=validate.Length(min=1, max=50))
    name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    environment = fields.String(load_default="sandbox", validate=validate.OneOf(PaymentGatewayAccount.ENVIRONMENTS))
    store_id = fields.String(allow_none=True, load_default=None, validate=validate.Length(max=36))
    is_active = fields.Boolean()
    config = fields.Dict(load_default=dict)


account_schema = GatewayAccountSchema()
accounts_schema = GatewayAccountSchema(many=True)
account_input_schema = GatewayAccountInputSchema()
account_update_schema = GatewayAccountInputSchema(partial=True, exclude=("gateway",))


def _json() -> dict:
    return request.get_json(silent=True) or {}


@gateways_admin_bp.route("/catalog", methods=["GET"])
@admin_required
def catalog():
    return jsonify(gateway_catalog()), 200


@gateways_admin_bp.route("/accounts", methods=["GET"])
@admin_required
def list_accounts():
    return jsonify(accounts_schema.dump(PaymentGatewayAccountService.list(request.args.get("store_id")))), 200


@gateways_admin_bp.route("/accounts", methods=["POST"])
@admin_required
def create_account():
    account = PaymentGatewayAccountService.create(account_input_schema.load(_json()), get_jwt_identity())
    return jsonify(account_schema.dump(account)), 201


@gateways_admin_bp.route("/accounts/<account_id>", methods=["GET"])
@admin_required
def get_account(account_id):
    return jsonify(account_schema.dump(PaymentGatewayAccountService.get(account_id))), 200


@gateways_admin_bp.route("/accounts/<account_id>", methods=["PUT"])
@admin_required
def update_account(account_id):
    account = PaymentGatewayAccountService.update(account_id, account_update_schema.load(_json()), get_jwt_identity())
    return jsonify(account_schema.dump(account)), 200


@gateways_admin_bp.route("/accounts/<account_id>", methods=["DELETE"])
@admin_required
def delete_account(account_id):
    PaymentGatewayAccountService.delete(account_id)
    return "", 204


@gateways_admin_bp.route("/accounts/<account_id>/test", methods=["POST"])
@limiter.limit("20/minute")
@admin_required
def test_account(account_id):
    return jsonify(account_schema.dump(PaymentGatewayAccountService.test(account_id))), 200
