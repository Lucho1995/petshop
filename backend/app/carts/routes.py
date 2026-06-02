from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.carts.schemas import cart_schema, cart_item_input_schema
from app.carts.services import CartService

carts_bp = Blueprint("carts", __name__)


@carts_bp.route("/", methods=["GET"])
@jwt_required()
def get_cart():
    cart = CartService.get_or_create_cart(get_jwt_identity())
    return jsonify(cart_schema.dump(cart)), 200


@carts_bp.route("/items", methods=["POST"])
@jwt_required()
def add_item():
    data = cart_item_input_schema.load(request.get_json())
    cart = CartService.add_item(get_jwt_identity(), data["variant_id"], data["quantity"])
    return jsonify(cart_schema.dump(cart)), 200


@carts_bp.route("/items/<item_id>", methods=["PUT"])
@jwt_required()
def update_item(item_id):
    data = cart_item_input_schema.load(request.get_json(), partial=True)
    cart = CartService.update_item(get_jwt_identity(), item_id, data.get("quantity", 1))
    return jsonify(cart_schema.dump(cart)), 200


@carts_bp.route("/items/<item_id>", methods=["DELETE"])
@jwt_required()
def remove_item(item_id):
    cart = CartService.remove_item(get_jwt_identity(), item_id)
    return jsonify(cart_schema.dump(cart)), 200


@carts_bp.route("/clear", methods=["DELETE"])
@jwt_required()
def clear_cart():
    cart = CartService.clear_cart(get_jwt_identity())
    return jsonify(cart_schema.dump(cart)), 200
