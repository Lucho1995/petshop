from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.sellers.schemas import seller_schema, sellers_schema
from app.sellers.services import SellerService
from app.shared.decorators import admin_required
from app.shared.pagination import paginate

sellers_bp = Blueprint("sellers", __name__)


@sellers_bp.route("/apply", methods=["POST"])
@jwt_required()
def apply_seller():
    data = seller_schema.load(request.get_json())
    seller = SellerService.apply(get_jwt_identity(), data)
    return jsonify(seller_schema.dump(seller)), 201


@sellers_bp.route("/me", methods=["GET"])
@jwt_required()
def get_my_seller_profile():
    seller = SellerService.get_seller_by_user(get_jwt_identity())
    return jsonify(seller_schema.dump(seller)), 200


@sellers_bp.route("/me", methods=["PUT"])
@jwt_required()
def update_my_seller_profile():
    data = seller_schema.load(request.get_json(), partial=True)
    seller = SellerService.update_seller(get_jwt_identity(), data)
    return jsonify(seller_schema.dump(seller)), 200


@sellers_bp.route("/<seller_id>", methods=["GET"])
def get_seller(seller_id):
    seller = SellerService.get_seller(seller_id)
    return jsonify(seller_schema.dump(seller)), 200


@sellers_bp.route("/", methods=["GET"])
def list_sellers():
    query = SellerService.list_sellers()
    return jsonify(paginate(query, sellers_schema)), 200


@sellers_bp.route("/<seller_id>/approve", methods=["POST"])
@admin_required
def approve_seller(seller_id):
    seller = SellerService.approve(seller_id)
    return jsonify(seller_schema.dump(seller)), 200
