from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.notifications.schemas import notification_schema, notifications_schema
from app.notifications.services import NotificationService
from app.shared.pagination import paginate

notifications_bp = Blueprint("notifications", __name__)


@notifications_bp.route("/", methods=["GET"])
@jwt_required()
def list_notifications():
    query = NotificationService.list_user_notifications(get_jwt_identity())
    return jsonify(paginate(query, notifications_schema)), 200


@notifications_bp.route("/unread-count", methods=["GET"])
@jwt_required()
def unread_count():
    count = NotificationService.unread_count(get_jwt_identity())
    return jsonify({"unread_count": count}), 200


@notifications_bp.route("/<notification_id>/read", methods=["PUT"])
@jwt_required()
def mark_as_read(notification_id):
    notif = NotificationService.mark_as_read(notification_id, get_jwt_identity())
    return jsonify(notification_schema.dump(notif)), 200


@notifications_bp.route("/read-all", methods=["PUT"])
@jwt_required()
def mark_all_as_read():
    count = NotificationService.mark_all_as_read(get_jwt_identity())
    return jsonify({"marked_read": count}), 200
