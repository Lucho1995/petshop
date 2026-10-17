from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.orders.schemas import order_schema, orders_schema, create_order_schema
from app.orders.services import OrderService
from app.shared.decorators import admin_required
from app.shared.pagination import paginate

orders_bp = Blueprint("orders", __name__)


@orders_bp.route("/", methods=["POST"])
@jwt_required()
def create_order():
    data = create_order_schema.load(request.get_json())
    order = OrderService.create_order(get_jwt_identity(), data)
    return jsonify(order_schema.dump(order)), 201


@orders_bp.route("/", methods=["GET"])
@jwt_required()
def list_orders():
    query = OrderService.list_user_orders(get_jwt_identity())
    return jsonify(paginate(query, orders_schema)), 200


@orders_bp.route("/<order_id>", methods=["GET"])
@jwt_required()
def get_order(order_id):
    order = OrderService.get_order(order_id, get_jwt_identity())
    return jsonify(order_schema.dump(order)), 200


@orders_bp.route("/<order_id>/cancel", methods=["POST"])
@jwt_required()
def cancel_order(order_id):
    order = OrderService.cancel_order(order_id, get_jwt_identity())
    return jsonify(order_schema.dump(order)), 200


@orders_bp.route("/<order_id>/status", methods=["PUT"])
@admin_required
def update_order_status(order_id):
    status = (request.get_json(silent=True) or {}).get("status")
    order = OrderService.update_status(order_id, status)
    return jsonify(order_schema.dump(order)), 200
