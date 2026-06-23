from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.products.schemas import (
    product_schema,
    products_schema,
    category_schema,
    categories_schema,
    variant_schema,
)
from app.products.services import ProductService, CategoryService
from app.shared.decorators import admin_required, seller_required
from app.shared.pagination import paginate

products_bp = Blueprint("products", __name__)


# --- Products ---

@products_bp.route("/", methods=["POST"])
@seller_required
def create_product():
    data = product_schema.load(request.get_json())
    product = ProductService.create_product(get_jwt_identity(), data)
    return jsonify(product_schema.dump(product)), 201


@products_bp.route("/", methods=["GET"])
def list_products():
    filters = {
        "pet_type": request.args.get("pet_type"),
        "brand": request.args.get("brand"),
        "store_id": request.args.get("store_id"),
        "category_id": request.args.get("category_id"),
        "search": request.args.get("search"),
        "min_price": request.args.get("min_price", type=float),
        "max_price": request.args.get("max_price", type=float),
    }
    query = ProductService.list_products(filters)
    return jsonify(paginate(query, products_schema)), 200


@products_bp.route("/featured", methods=["GET"])
def list_featured():
    products = ProductService.list_featured_products(limit=10)
    return jsonify(products_schema.dump(products)), 200


@products_bp.route("/<product_id>", methods=["GET"])
def get_product(product_id):
    product = ProductService.get_product(product_id)
    return jsonify(product_schema.dump(product)), 200


@products_bp.route("/<product_id>", methods=["PUT"])
@seller_required
def update_product(product_id):
    data = product_schema.load(request.get_json(), partial=True)
    product = ProductService.update_product(get_jwt_identity(), product_id, data)
    return jsonify(product_schema.dump(product)), 200


@products_bp.route("/<product_id>", methods=["DELETE"])
@seller_required
def delete_product(product_id):
    ProductService.delete_product(get_jwt_identity(), product_id)
    return jsonify({"message": "Product deactivated"}), 200


@products_bp.route("/<product_id>/variants", methods=["POST"])
@seller_required
def add_variant(product_id):
    data = variant_schema.load(request.get_json())
    variant = ProductService.add_variant(get_jwt_identity(), product_id, data)
    return jsonify(variant_schema.dump(variant)), 201


# --- Categories ---

@products_bp.route("/categories", methods=["POST"])
@admin_required
def create_category():
    data = category_schema.load(request.get_json())
    category = CategoryService.create_category(data)
    return jsonify(category_schema.dump(category)), 201


@products_bp.route("/categories", methods=["GET"])
def list_categories():
    cats = CategoryService.list_categories()
    return jsonify(categories_schema.dump(cats)), 200


@products_bp.route("/categories/<category_id>", methods=["GET"])
def get_category(category_id):
    cat = CategoryService.get_category(category_id)
    return jsonify(category_schema.dump(cat)), 200
