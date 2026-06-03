from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.checkout.services import CheckoutService
from app.checkout.schemas import (
    PaymentMethodSchema,
    ShippingMethodSchema,
    CheckoutSchema,
    UpdateCheckoutSchema,
)

checkout_bp = Blueprint("checkout", __name__)


@checkout_bp.route("/payment-methods")
@jwt_required()
def list_payment_methods():
    """List available payment methods."""
    methods = CheckoutService.list_payment_methods()
    return jsonify(PaymentMethodSchema(many=True).dump(methods))


@checkout_bp.route("/shipping-methods")
@jwt_required()
def list_shipping_methods():
    """List available shipping methods."""
    methods = CheckoutService.list_shipping_methods()
    return jsonify(ShippingMethodSchema(many=True).dump(methods))


@checkout_bp.route("/", methods=["POST"])
@jwt_required()
def create_checkout():
    """Create or resume a checkout session."""
    checkout = CheckoutService.create_checkout(get_jwt_identity())
    return jsonify(CheckoutSchema().dump(checkout)), 201


@checkout_bp.route("/", methods=["GET"])
@jwt_required()
def get_checkout():
    """Get current active checkout."""
    checkout = CheckoutService.get_checkout(get_jwt_identity())
    return jsonify(CheckoutSchema().dump(checkout))


@checkout_bp.route("/", methods=["PUT"])
@jwt_required()
def update_checkout():
    """Update checkout options (address, shipping, payment, coupon)."""
    data = UpdateCheckoutSchema().load(request.get_json())
    checkout = CheckoutService.update_checkout(get_jwt_identity(), data)
    return jsonify(CheckoutSchema().dump(checkout))


@checkout_bp.route("/complete", methods=["POST"])
@jwt_required()
def complete_checkout():
    """Finalize checkout: create order and initiate payment."""
    result = CheckoutService.complete_checkout(get_jwt_identity())
    return jsonify(result), 201
