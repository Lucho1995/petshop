from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.reviews.schemas import review_schema, reviews_schema
from app.reviews.services import ReviewService
from app.shared.pagination import paginate

reviews_bp = Blueprint("reviews", __name__)


@reviews_bp.route("/", methods=["POST"])
@jwt_required()
def create_review():
    data = review_schema.load(request.get_json())
    review = ReviewService.create_review(get_jwt_identity(), data)
    return jsonify(review_schema.dump(review)), 201


@reviews_bp.route("/product/<product_id>", methods=["GET"])
def list_product_reviews(product_id):
    query = ReviewService.list_product_reviews(product_id)
    return jsonify(paginate(query, reviews_schema)), 200


@reviews_bp.route("/product/<product_id>/rating", methods=["GET"])
def get_product_rating(product_id):
    rating = ReviewService.get_product_rating(product_id)
    return jsonify(rating), 200
