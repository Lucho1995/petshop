from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.promotions.schemas import promotion_schema, promotions_schema, coupon_schema
from app.promotions.services import PromotionService
from app.shared.decorators import seller_required, admin_required, is_admin
from app.shared.pagination import paginate
from app.shared.errors import AppError

promotions_bp = Blueprint("promotions", __name__)


@promotions_bp.route("/", methods=["POST"])
@seller_required
def create_promotion():
    data = promotion_schema.load(request.get_json())
    promo = PromotionService.create_promotion(data, get_jwt_identity(), is_admin())
    return jsonify(promotion_schema.dump(promo)), 201


@promotions_bp.route("/", methods=["GET"])
def list_promotions():
    query = PromotionService.list_active_promotions()
    return jsonify(paginate(query, promotions_schema)), 200


@promotions_bp.route("/coupons", methods=["POST"])
@seller_required
def create_coupon():
    data = coupon_schema.load(request.get_json())
    coupon = PromotionService.create_coupon(data, get_jwt_identity(), is_admin())
    return jsonify(coupon_schema.dump(coupon)), 201


@promotions_bp.route("/coupons/validate", methods=["POST"])
@jwt_required()
def validate_coupon():
    data = request.get_json(silent=True) or {}
    code = data.get("code")
    if not isinstance(code, str) or not 0 < len(code) <= 50:
        raise AppError("A valid coupon code is required")
    coupon = PromotionService.validate_coupon(code)
    return jsonify(coupon_schema.dump(coupon)), 200
