from functools import wraps

from flask_jwt_extended import get_jwt, verify_jwt_in_request

from app.shared.errors import ForbiddenError


def roles_required(*roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            user_role = claims.get("role", "")
            if user_role not in roles:
                raise ForbiddenError("Insufficient permissions")
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def is_admin() -> bool:
    """Whether the JWT on the current request belongs to an admin."""
    return get_jwt().get("role") == "admin"


def admin_required(fn):
    return roles_required("admin")(fn)


def vet_required(fn):
    return roles_required("vet")(fn)


def seller_required(fn):
    return roles_required("seller", "admin")(fn)
