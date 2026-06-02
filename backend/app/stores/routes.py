from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.stores.schemas import store_schema, stores_schema
from app.stores.services import StoreService
from app.shared.pagination import paginate

stores_bp = Blueprint("stores", __name__)


@stores_bp.route("/", methods=["POST"])
@jwt_required()
def create_store():
    data = store_schema.load(request.get_json())
    store = StoreService.create_store(get_jwt_identity(), data)
    return jsonify(store_schema.dump(store)), 201


@stores_bp.route("/", methods=["GET"])
def list_stores():
    query = StoreService.list_stores()
    return jsonify(paginate(query, stores_schema)), 200


@stores_bp.route("/<store_id>", methods=["GET"])
def get_store(store_id):
    store = StoreService.get_store(store_id)
    return jsonify(store_schema.dump(store)), 200


@stores_bp.route("/slug/<slug>", methods=["GET"])
def get_store_by_slug(slug):
    store = StoreService.get_store_by_slug(slug)
    return jsonify(store_schema.dump(store)), 200


@stores_bp.route("/<store_id>", methods=["PUT"])
@jwt_required()
def update_store(store_id):
    data = store_schema.load(request.get_json(), partial=True)
    store = StoreService.update_store(get_jwt_identity(), store_id, data)
    return jsonify(store_schema.dump(store)), 200


@stores_bp.route("/mine", methods=["GET"])
@jwt_required()
def my_stores():
    stores = StoreService.get_seller_stores(get_jwt_identity())
    return jsonify(stores_schema.dump(stores.all())), 200
