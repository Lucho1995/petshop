from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from app.inventory.schemas import inventory_schema, stock_update_schema
from app.inventory.services import InventoryService
from app.shared.decorators import seller_required

inventory_bp = Blueprint("inventory", __name__)


@inventory_bp.route("/<variant_id>", methods=["GET"])
def get_stock(variant_id):
    inv = InventoryService.get_stock(variant_id)
    return jsonify(inventory_schema.dump(inv)), 200


@inventory_bp.route("/<variant_id>", methods=["PUT"])
@seller_required
def update_stock(variant_id):
    data = stock_update_schema.load(request.get_json())
    inv = InventoryService.set_stock(variant_id, data["quantity"], data.get("notes"))
    return jsonify(inventory_schema.dump(inv)), 200
