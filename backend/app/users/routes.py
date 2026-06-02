from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.users.schemas import user_schema, address_schema, addresses_schema
from app.users.services import UserService

users_bp = Blueprint("users", __name__)


@users_bp.route("/me", methods=["GET"])
@jwt_required()
def get_profile():
    user = UserService.get_profile(get_jwt_identity())
    return jsonify(user_schema.dump(user)), 200


@users_bp.route("/me", methods=["PUT"])
@jwt_required()
def update_profile():
    data = user_schema.load(request.get_json(), partial=True)
    user = UserService.update_profile(get_jwt_identity(), data)
    return jsonify(user_schema.dump(user)), 200


@users_bp.route("/me/addresses", methods=["GET"])
@jwt_required()
def list_addresses():
    addrs = UserService.list_addresses(get_jwt_identity())
    return jsonify(addresses_schema.dump(addrs)), 200


@users_bp.route("/me/addresses", methods=["POST"])
@jwt_required()
def add_address():
    data = address_schema.load(request.get_json())
    addr = UserService.add_address(get_jwt_identity(), data)
    return jsonify(address_schema.dump(addr)), 201


@users_bp.route("/me/addresses/<address_id>", methods=["PUT"])
@jwt_required()
def update_address(address_id):
    data = address_schema.load(request.get_json(), partial=True)
    addr = UserService.update_address(get_jwt_identity(), address_id, data)
    return jsonify(address_schema.dump(addr)), 200


@users_bp.route("/me/addresses/<address_id>", methods=["DELETE"])
@jwt_required()
def delete_address(address_id):
    UserService.delete_address(get_jwt_identity(), address_id)
    return jsonify({"message": "Address deleted"}), 200
