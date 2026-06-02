from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.auth.schemas import register_schema, login_schema, change_password_schema
from app.auth.services import AuthService

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register():
    data = register_schema.load(request.get_json())
    result = AuthService.register(data)
    return jsonify(result), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = login_schema.load(request.get_json())
    result = AuthService.login(data)
    return jsonify(result), 200


@auth_bp.route("/refresh", methods=["POST"])
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    result = AuthService.refresh(user_id)
    return jsonify(result), 200


@auth_bp.route("/change-password", methods=["PUT"])
@jwt_required()
def change_password():
    user_id = get_jwt_identity()
    data = change_password_schema.load(request.get_json())
    AuthService.change_password(user_id, data)
    return jsonify({"message": "Password updated successfully"}), 200
