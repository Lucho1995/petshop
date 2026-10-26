"""Admin: shipping companies (catalog) and their connections (carrier accounts)."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from marshmallow import fields, validate

from app.extensions import limiter, ma
from app.shared.decorators import admin_required
from app.shipping.accounts import CarrierAccountService
from app.shipping.carriers.registry import carrier_catalog
from app.shipping.models import CarrierAccount

carriers_admin_bp = Blueprint("carriers_admin", __name__)


class CarrierAccountSchema(ma.Schema):
    id = fields.String()
    carrier = fields.String()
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
        return CarrierAccountService.masked_secrets(obj)


class CarrierAccountInputSchema(ma.Schema):
    carrier = fields.String(required=True, validate=validate.Length(min=1, max=50))
    name = fields.String(required=True, validate=validate.Length(min=1, max=120))
    environment = fields.String(load_default="sandbox", validate=validate.OneOf(CarrierAccount.ENVIRONMENTS))
    store_id = fields.String(allow_none=True, load_default=None, validate=validate.Length(max=36))
    is_active = fields.Boolean()
    config = fields.Dict(load_default=dict)


account_schema = CarrierAccountSchema()
accounts_schema = CarrierAccountSchema(many=True)
account_input_schema = CarrierAccountInputSchema()
account_update_schema = CarrierAccountInputSchema(partial=True, exclude=("carrier",))


def _json() -> dict:
    return request.get_json(silent=True) or {}


@carriers_admin_bp.route("/catalog", methods=["GET"])
@admin_required
def catalog():
    return jsonify(carrier_catalog()), 200


@carriers_admin_bp.route("/accounts", methods=["GET"])
@admin_required
def list_accounts():
    return jsonify(accounts_schema.dump(CarrierAccountService.list(request.args.get("store_id")))), 200


@carriers_admin_bp.route("/accounts", methods=["POST"])
@admin_required
def create_account():
    account = CarrierAccountService.create(account_input_schema.load(_json()), get_jwt_identity())
    return jsonify(account_schema.dump(account)), 201


@carriers_admin_bp.route("/accounts/<account_id>", methods=["GET"])
@admin_required
def get_account(account_id):
    return jsonify(account_schema.dump(CarrierAccountService.get(account_id))), 200


@carriers_admin_bp.route("/accounts/<account_id>", methods=["PUT"])
@admin_required
def update_account(account_id):
    account = CarrierAccountService.update(account_id, account_update_schema.load(_json()), get_jwt_identity())
    return jsonify(account_schema.dump(account)), 200


@carriers_admin_bp.route("/accounts/<account_id>", methods=["DELETE"])
@admin_required
def delete_account(account_id):
    CarrierAccountService.delete(account_id)
    return "", 204


@carriers_admin_bp.route("/accounts/<account_id>/test", methods=["POST"])
@limiter.limit("20/minute")
@admin_required
def test_account(account_id):
    return jsonify(account_schema.dump(CarrierAccountService.test(account_id))), 200
