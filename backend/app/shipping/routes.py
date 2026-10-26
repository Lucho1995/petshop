from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required, verify_jwt_in_request

from app.extensions import limiter
from app.shipping.quotes import branches_for
from app.shipping.schemas import (
    quote_request_schema,
    create_shipment_schema,
    shipment_schema,
)
from app.shipping.services import ShippingService
from app.shared.decorators import seller_required, is_admin
from app.shared.errors import AppError

shipping_bp = Blueprint("shipping", __name__)


@shipping_bp.route("/quote", methods=["POST"])
@limiter.limit("30/minute")
def quote():
    """Shipping options per shipment group, with signed quote tokens.

    Public, so the product page can price shipping before login; my addresses
    and my cart require a session.
    """
    data = quote_request_schema.load(request.get_json(silent=True) or {})
    verify_jwt_in_request(optional=True)
    return jsonify(ShippingService.quote(data, get_jwt_identity())), 200


@shipping_bp.route("/branches", methods=["GET"])
@limiter.limit("30/minute")
def branches():
    token = request.args.get("quote_token")
    if not token:
        raise AppError("quote_token is required")
    return jsonify(branches_for(token, request.args.get("province"))), 200


@shipping_bp.route("/", methods=["POST"])
@seller_required
def create_shipment():
    data = create_shipment_schema.load(request.get_json())
    shipment = ShippingService.create_shipment(
        data["order_id"], data["carrier"], get_jwt_identity(), is_admin(), data.get("tracking_number")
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
