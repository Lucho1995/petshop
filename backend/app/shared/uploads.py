from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.extensions import limiter
from app.shared.storage import StorageService
from app.shared.decorators import seller_required, admin_required
from app.shared.errors import AppError

uploads_bp = Blueprint("uploads", __name__)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp"}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB


def _detect_image_type(header: bytes):
    """Return (extension, mime type) from the file's magic bytes, or None."""
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png", "image/png"
    if header.startswith(b"\xff\xd8\xff"):
        return "jpg", "image/jpeg"
    if header[:6] in (b"GIF87a", b"GIF89a"):
        return "gif", "image/gif"
    if header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "webp", "image/webp"
    return None


def _validate_file(file):
    """Validate an uploaded image and return (data, safe filename, mime type)."""
    if not file or file.filename == "":
        raise AppError("No file provided")

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise AppError(f"File type not allowed. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    data = file.read(MAX_FILE_SIZE + 1)
    if len(data) > MAX_FILE_SIZE:
        raise AppError("File too large. Maximum 5MB allowed")

    # Trust the content, not the client's filename or Content-Type
    detected = _detect_image_type(data[:16])
    if not detected:
        raise AppError("File content is not a valid image")
    real_ext, mime = detected

    return data, f"upload.{real_ext}", mime


@uploads_bp.route("/products", methods=["POST"])
@limiter.limit("30/minute")
@seller_required
def upload_product_image():
    """Upload a product image to S3."""
    file_data, filename, mime = _validate_file(request.files.get("file"))
    url = StorageService.upload_product_image(file_data, filename, mime)

    return jsonify({"url": url}), 201


@uploads_bp.route("/avatar", methods=["POST"])
@limiter.limit("10/minute")
@jwt_required()
def upload_avatar():
    """Upload a user avatar."""
    file_data, filename, mime = _validate_file(request.files.get("file"))
    url = StorageService.upload_avatar(file_data, filename, mime)

    # Update user's avatar_url
    from app.auth.models import User
    user_id = get_jwt_identity()
    user = User.get_by_id(user_id)
    if user:
        user.avatar_url = url
        user.save()

    return jsonify({"url": url}), 201


@uploads_bp.route("/stores", methods=["POST"])
@limiter.limit("30/minute")
@seller_required
def upload_store_logo():
    """Upload a store logo."""
    file_data, filename, mime = _validate_file(request.files.get("file"))
    url = StorageService.upload_store_logo(file_data, filename, mime)

    return jsonify({"url": url}), 201


@uploads_bp.route("", methods=["DELETE"])
@admin_required
def delete_upload():
    """Delete an uploaded file by URL.

    Admin only: uploads aren't tracked per owner, so any other user could
    otherwise delete someone else's images.
    """
    data = request.get_json(silent=True) or {}
    url = data.get("url")
    if not url or not isinstance(url, str):
        raise AppError("URL is required")

    success = StorageService.delete_file(url)
    if success:
        return jsonify({"message": "File deleted"})
    return jsonify({"error": "Failed to delete file"}), 400
