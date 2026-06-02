from flask import Blueprint, request, jsonify

from app.shared.decorators import admin_required
from app.shared.pagination import paginate
from app.admin.services import AdminService
from app.admin.schemas import (
    DashboardStatsSchema,
    AdminUserSchema,
    AdminUpdateUserSchema,
    AdminProductSchema,
    AdminOrderSchema,
    AdminStoreSchema,
    AdminSellerSchema,
)

admin_bp = Blueprint("admin", __name__)


@admin_bp.route("/dashboard")
@admin_required
def dashboard():
    stats = AdminService.dashboard_stats()
    schema = DashboardStatsSchema()
    return jsonify(schema.dump(stats))


# --- Users ---
@admin_bp.route("/users")
@admin_required
def list_users():
    query = AdminService.list_users()
    return jsonify(paginate(query, AdminUserSchema(many=True)))


@admin_bp.route("/users/<user_id>")
@admin_required
def get_user(user_id):
    user = AdminService.get_user(user_id)
    return jsonify(AdminUserSchema().dump(user))


@admin_bp.route("/users/<user_id>", methods=["PUT"])
@admin_required
def update_user(user_id):
    data = AdminUpdateUserSchema().load(request.get_json())
    user = AdminService.update_user(user_id, data)
    return jsonify(AdminUserSchema().dump(user))


@admin_bp.route("/users/<user_id>", methods=["DELETE"])
@admin_required
def delete_user(user_id):
    AdminService.delete_user(user_id)
    return jsonify({"message": "User deactivated"})


# --- Products ---
@admin_bp.route("/products")
@admin_required
def list_products():
    query = AdminService.list_all_products()
    return jsonify(paginate(query, AdminProductSchema(many=True)))


@admin_bp.route("/products/<product_id>/toggle", methods=["POST"])
@admin_required
def toggle_product(product_id):
    product = AdminService.toggle_product(product_id)
    return jsonify(AdminProductSchema().dump(product))


@admin_bp.route("/products/<product_id>/feature", methods=["POST"])
@admin_required
def feature_product(product_id):
    product = AdminService.feature_product(product_id)
    return jsonify(AdminProductSchema().dump(product))


# --- Orders ---
@admin_bp.route("/orders")
@admin_required
def list_orders():
    query = AdminService.list_all_orders()
    return jsonify(paginate(query, AdminOrderSchema(many=True)))


@admin_bp.route("/orders/<order_id>/status", methods=["PUT"])
@admin_required
def update_order_status(order_id):
    data = request.get_json()
    order = AdminService.update_order_status(order_id, data["status"])
    return jsonify(AdminOrderSchema().dump(order))


# --- Stores ---
@admin_bp.route("/stores")
@admin_required
def list_stores():
    query = AdminService.list_all_stores()
    return jsonify(paginate(query, AdminStoreSchema(many=True)))


@admin_bp.route("/stores/<store_id>/toggle", methods=["POST"])
@admin_required
def toggle_store(store_id):
    store = AdminService.toggle_store(store_id)
    return jsonify(AdminStoreSchema().dump(store))


# --- Sellers ---
@admin_bp.route("/sellers")
@admin_required
def list_sellers():
    query = AdminService.list_sellers()
    return jsonify(paginate(query, AdminSellerSchema(many=True)))


@admin_bp.route("/sellers/<seller_id>/approve", methods=["POST"])
@admin_required
def approve_seller(seller_id):
    seller = AdminService.approve_seller(seller_id)
    return jsonify(AdminSellerSchema().dump(seller))


@admin_bp.route("/sellers/<seller_id>/reject", methods=["POST"])
@admin_required
def reject_seller(seller_id):
    seller = AdminService.reject_seller(seller_id)
    return jsonify(AdminSellerSchema().dump(seller))
