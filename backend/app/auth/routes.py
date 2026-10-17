from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    set_access_cookies,
    set_refresh_cookies,
    unset_jwt_cookies,
)

from app.auth.schemas import register_schema, login_schema, change_password_schema
from app.auth.services import AuthService
from app.extensions import limiter
from app.shared.errors import AppError
from app.shared.recaptcha import verify_recaptcha

auth_bp = Blueprint("auth", __name__)


def _session_response(result: dict, status: int):
    """Put the tokens in httpOnly cookies; only the user goes in the body."""
    resp = jsonify({"user": result["user"]})
    set_access_cookies(resp, result["access_token"])
    set_refresh_cookies(resp, result["refresh_token"])
    return resp, status


@auth_bp.route("/register", methods=["POST"])
@limiter.limit("5/minute;20/hour")
def register():
    data = register_schema.load(request.get_json())
    # Honeypot: the field is invisible to people, so any value means a bot
    if data.pop("website", None):
        raise AppError("Registration rejected")
    verify_recaptcha(data.pop("recaptcha_token", None), "register")
    result = AuthService.register(data)
    return _session_response(result, 201)


@auth_bp.route("/login", methods=["POST"])
@limiter.limit("5/minute;30/hour")
def login():
    data = login_schema.load(request.get_json())
    verify_recaptcha(data.pop("recaptcha_token", None), "login")
    result = AuthService.login(data)
    return _session_response(result, 200)


@auth_bp.route("/refresh", methods=["POST"])
@limiter.limit("30/minute")
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    result = AuthService.refresh(user_id)
    resp = jsonify({"message": "Token refreshed"})
    set_access_cookies(resp, result["access_token"])
    return resp, 200


@auth_bp.route("/logout", methods=["POST"])
def logout():
    # No JWT required: an expired session must still be able to clear its cookies
    resp = jsonify({"message": "Logged out"})
    unset_jwt_cookies(resp)
    return resp, 200


@auth_bp.route("/change-password", methods=["PUT"])
@limiter.limit("5/minute")
@jwt_required()
def change_password():
    user_id = get_jwt_identity()
    data = change_password_schema.load(request.get_json())
    AuthService.change_password(user_id, data)
    return jsonify({"message": "Password updated successfully"}), 200
