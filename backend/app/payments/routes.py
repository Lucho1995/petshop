from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.payments.schemas import create_payment_schema, payment_schema
from app.payments.services import PaymentService

payments_bp = Blueprint("payments", __name__)


@payments_bp.route("/", methods=["POST"])
@jwt_required()
def create_payment():
    data = create_payment_schema.load(request.get_json())
    result = PaymentService.create_payment(get_jwt_identity(), data)
    return jsonify(result), 201


@payments_bp.route("/order/<order_id>", methods=["GET"])
@jwt_required()
def get_payment(order_id):
    payment = PaymentService.get_payment(order_id, get_jwt_identity())
    return jsonify(payment_schema.dump(payment)), 200


@payments_bp.route("/webhooks/<provider_name>", methods=["POST"])
def payment_webhook(provider_name):
    # Pass raw body so Stripe can verify signatures
    try:
        PaymentService.handle_webhook(provider_name, request.get_data(), dict(request.headers))
    except KeyError:  # unknown gateway in the URL
        return jsonify({"error": "Not found"}), 404
    return jsonify({"received": True}), 200
