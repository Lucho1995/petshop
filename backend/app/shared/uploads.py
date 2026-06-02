from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.shared.storage import StorageService
from app.shared.decorators import seller_required
from app.shared.errors import AppError

uploads_bp = Blueprint("uploads", __name__)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp"}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB


def _validate_file(file):
    if not file or file.filename == "":
        raise AppError("No file provided")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise AppError(f"File type not allowed. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    file.seek(0, 2)
    size = file.tell()
    file.seek(0)
    if size > MAX_FILE_SIZE:
        raise AppError("File too large. Maximum 5MB allowed")

    return ext


@uploads_bp.route("/products", methods=["POST"])
@seller_required
def upload_product_image():
    """Upload a product image to Azure Blob Storage."""
    file = request.files.get("file")
    _validate_file(file)

    file_data = file.read()
    url = StorageService.upload_product_image(
        file_data, file.filename, file.content_type
    )

    return jsonify({"url": url}), 201


@uploads_bp.route("/avatar", methods=["POST"])
@jwt_required()
def upload_avatar():
    """Upload a user avatar."""
    file = request.files.get("file")
    _validate_file(file)

    file_data = file.read()
    url = StorageService.upload_avatar(
        file_data, file.filename, file.content_type
    )

    # Update user's avatar_url
    from app.auth.models import User
    user_id = get_jwt_identity()
    user = User.get_by_id(user_id)
    if user:
        user.avatar_url = url
        user.save()

    return jsonify({"url": url}), 201


@uploads_bp.route("/stores", methods=["POST"])
@seller_required
def upload_store_logo():
    """Upload a store logo."""
    file = request.files.get("file")
    _validate_file(file)

    file_data = file.read()
    url = StorageService.upload_store_logo(
        file_data, file.filename, file.content_type
    )

    return jsonify({"url": url}), 201


@uploads_bp.route("", methods=["DELETE"])
@jwt_required()
def delete_upload():
    """Delete an uploaded file by URL."""
    data = request.get_json()
    url = data.get("url")
    if not url:
        raise AppError("URL is required")

    success = StorageService.delete_file(url)
    if success:
        return jsonify({"message": "File deleted"})
    return jsonify({"error": "Failed to delete file"}), 400
