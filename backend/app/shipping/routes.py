from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.shipping.schemas import (
    quote_request_schema,
    quote_schema,
    create_shipment_schema,
    shipment_schema,
)
from app.shipping.services import ShippingService
from app.shared.decorators import seller_required, is_admin

shipping_bp = Blueprint("shipping", __name__)


@shipping_bp.route("/quotes", methods=["POST"])
@jwt_required()
def get_quotes():
    data = quote_request_schema.load(request.get_json())
    quotes = ShippingService.get_quotes(
        data["origin_zip"],
        data["destination_zip"],
        data["weight_kg"],
    )
    return jsonify([{
        "carrier": q.carrier,
        "service_name": q.service_name,
        "cost": q.cost,
        "currency": q.currency,
        "estimated_days": q.estimated_days,
    } for q in quotes]), 200


@shipping_bp.route("/", methods=["POST"])
@seller_required
def create_shipment():
    data = create_shipment_schema.load(request.get_json())
    shipment = ShippingService.create_shipment(
        data["order_id"], data["carrier"], get_jwt_identity(), is_admin()
    )
    return jsonify(shipment_schema.dump(shipment)), 201


@shipping_bp.route("/<shipment_id>/track", methods=["GET"])
@jwt_required()
def track_shipment(shipment_id):
    info = ShippingService.track_shipment(shipment_id, get_jwt_identity(), is_admin())
    return jsonify(info), 200


@shipping_bp.route("/order/<order_id>", methods=["GET"])
@jwt_required()
def get_shipment_by_order(order_id):
    shipment = ShippingService.get_shipment_by_order(order_id, get_jwt_identity(), is_admin())
    return jsonify(shipment_schema.dump(shipment)), 200
