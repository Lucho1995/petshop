from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from app.promotions.schemas import promotion_schema, promotions_schema, coupon_schema
from app.promotions.services import PromotionService
from app.shared.decorators import seller_required, admin_required
from app.shared.pagination import paginate

promotions_bp = Blueprint("promotions", __name__)


@promotions_bp.route("/", methods=["POST"])
@seller_required
def create_promotion():
    data = promotion_schema.load(request.get_json())
    promo = PromotionService.create_promotion(data)
    return jsonify(promotion_schema.dump(promo)), 201


@promotions_bp.route("/", methods=["GET"])
def list_promotions():
    query = PromotionService.list_active_promotions()
    return jsonify(paginate(query, promotions_schema)), 200


@promotions_bp.route("/coupons", methods=["POST"])
@seller_required
def create_coupon():
    data = coupon_schema.load(request.get_json())
    coupon = PromotionService.create_coupon(data)
    return jsonify(coupon_schema.dump(coupon)), 201


@promotions_bp.route("/coupons/validate", methods=["POST"])
@jwt_required()
def validate_coupon():
    code = request.get_json().get("code", "")
    coupon = PromotionService.validate_coupon(code)
    return jsonify(coupon_schema.dump(coupon)), 200
