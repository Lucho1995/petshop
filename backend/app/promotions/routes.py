from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import limiter
from app.promotions.models import Coupon, Promotion, PromotionRedemption
from app.promotions.schemas import (
    admin_promotion_schema,
    admin_promotions_schema,
    coupon_schema,
    coupons_schema,
    create_coupons_schema,
    legacy_coupon_schema,
    promotion_schema,
    promotions_schema,
    redemptions_schema,
    update_coupon_schema,
)
from app.promotions.services import PromotionService
from app.shared.decorators import admin_required, is_admin, seller_required
from app.shared.errors import AppError
from app.shared.pagination import paginate

promotions_bp = Blueprint("promotions", __name__)


def _body() -> dict:
    return request.get_json(silent=True) or {}


# --- Public / customer ---

@promotions_bp.route("/", methods=["GET"])
def list_promotions():
    query = PromotionService.list_active_promotions().filter(Promotion.requires_coupon.is_(False))
    return jsonify(paginate(query, promotions_schema)), 200


@promotions_bp.route("/wallet", methods=["GET"])
@jwt_required()
def my_wallet():
    return jsonify(PromotionService.wallet(get_jwt_identity())), 200


@promotions_bp.route("/coupons/validate", methods=["POST"])
@limiter.limit("20/minute")
@jwt_required()
def validate_coupon():
    code = _body().get("code")
    if not isinstance(code, str) or not 0 < len(code) <= 50:
        raise AppError("A valid coupon code is required")
    coupon = PromotionService.validate_coupon(code, get_jwt_identity())
    return jsonify({"code": coupon.code, "promotion": PromotionService.summary(coupon.promotion)}), 200


# --- Sellers (promotions of their own stores) ---

@promotions_bp.route("/", methods=["POST"])
@seller_required
def create_promotion():
    data = promotion_schema.load(_body())
    promo = PromotionService.create_promotion(data, get_jwt_identity(), is_admin())
    return jsonify(promotion_schema.dump(promo)), 201


@promotions_bp.route("/coupons", methods=["POST"])
@seller_required
def create_coupon():
    data = legacy_coupon_schema.load(_body())
    coupon = PromotionService.create_coupon(data, get_jwt_identity(), is_admin())
    return jsonify(coupon_schema.dump(coupon)), 201


# --- Admin ---

@promotions_bp.route("/admin/promotions", methods=["GET"])
@admin_required
def admin_list():
    status = request.args.get("status") or ""
    kind = request.args.get("kind") or ""
    if status and status not in ("active", "scheduled", "expired", "inactive"):
        raise AppError("Invalid status filter")
    if kind and kind not in Promotion.KINDS:
        raise AppError("Invalid kind filter")
    query = PromotionService.list_admin((request.args.get("search") or "").strip()[:100], status, kind)
    return jsonify(paginate(query, admin_promotions_schema)), 200


@promotions_bp.route("/admin/promotions", methods=["POST"])
@admin_required
def admin_create():
    data = promotion_schema.load(_body())
    promo = PromotionService.create_promotion(data, get_jwt_identity(), True)
    return jsonify(admin_promotion_schema.dump(promo)), 201


@promotions_bp.route("/admin/promotions/<promotion_id>", methods=["GET"])
@admin_required
def admin_get(promotion_id):
    return jsonify(admin_promotion_schema.dump(PromotionService.get(promotion_id))), 200


@promotions_bp.route("/admin/promotions/<promotion_id>", methods=["PUT"])
@admin_required
def admin_update(promotion_id):
    # Full payload: kind-specific rules need every field together
    data = promotion_schema.load(_body())
    return jsonify(admin_promotion_schema.dump(PromotionService.update_promotion(promotion_id, data))), 200


@promotions_bp.route("/admin/promotions/<promotion_id>/active", methods=["PUT"])
@admin_required
def admin_set_active(promotion_id):
    active = _body().get("is_active")
    if not isinstance(active, bool):
        raise AppError("'is_active' must be true or false")
    return jsonify(admin_promotion_schema.dump(PromotionService.set_active(promotion_id, active))), 200


@promotions_bp.route("/admin/promotions/<promotion_id>", methods=["DELETE"])
@admin_required
def admin_delete(promotion_id):
    PromotionService.delete_promotion(promotion_id)
    return jsonify({"message": "Promotion deleted"}), 200


@promotions_bp.route("/admin/promotions/<promotion_id>/coupons", methods=["GET"])
@admin_required
def admin_list_coupons(promotion_id):
    PromotionService.get(promotion_id)
    query = Coupon.query.filter_by(promotion_id=promotion_id).order_by(Coupon.created_at.desc())
    return jsonify(paginate(query, coupons_schema)), 200


@promotions_bp.route("/admin/promotions/<promotion_id>/coupons", methods=["POST"])
@limiter.limit("30/minute")
@admin_required
def admin_create_coupons(promotion_id):
    data = create_coupons_schema.load(_body())
    coupons = PromotionService.create_coupons(promotion_id, data, get_jwt_identity(), True)
    return jsonify(coupons_schema.dump(coupons)), 201


@promotions_bp.route("/admin/coupons/<coupon_id>", methods=["PUT"])
@admin_required
def admin_update_coupon(coupon_id):
    data = update_coupon_schema.load(_body())
    return jsonify(coupon_schema.dump(PromotionService.update_coupon(coupon_id, data))), 200


@promotions_bp.route("/admin/coupons/<coupon_id>", methods=["DELETE"])
@admin_required
def admin_delete_coupon(coupon_id):
    PromotionService.delete_coupon(coupon_id)
    return jsonify({"message": "Coupon deleted"}), 200


@promotions_bp.route("/admin/promotions/<promotion_id>/redemptions", methods=["GET"])
@admin_required
def admin_redemptions(promotion_id):
    PromotionService.get(promotion_id)
    query = PromotionRedemption.query.filter_by(promotion_id=promotion_id).order_by(PromotionRedemption.created_at.desc())
    return jsonify(paginate(query, redemptions_schema)), 200
