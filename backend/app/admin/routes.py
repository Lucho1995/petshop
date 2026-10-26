from flask import Blueprint, request, jsonify

from app.shared.decorators import admin_required
from app.shared.pagination import paginate
from app.shared.errors import AppError
from app.admin.services import AdminService
from app.users.services import UserService
from app.users.schemas import address_schema, addresses_schema
from app.admin.schemas import (
    DashboardStatsSchema,
    AdminUserSchema,
    AdminUpdateUserSchema,
    AdminProductSchema,
    AdminUpdateProductSchema,
    AdminOrderSchema,
    AdminStoreSchema,
    AdminUpdateStoreSchema,
    AdminSellerSchema,
    AdminPaymentMethodSchema,
    AdminCreatePaymentMethodSchema,
    AdminShippingMethodSchema,
    AdminCreateShippingMethodSchema,
    AdminCountrySchema,
    AdminProvinceSchema,
    AdminShippingZoneSchema,
)

admin_bp = Blueprint("admin", __name__)


@admin_bp.route("/dashboard")
@admin_required
def dashboard():
    stats = AdminService.dashboard_stats()
    schema = DashboardStatsSchema()
    return jsonify(schema.dump(stats))


# --- Users ---
def _list_filters(*allowed_status: str) -> dict:
    """Common list filters: free-text search (bounded) and an optional status."""
    status = (request.args.get("status") or "").strip()
    if status and status not in allowed_status:
        raise AppError("Invalid status filter")
    return {"search": (request.args.get("search") or "").strip()[:100], "status": status}


@admin_bp.route("/users")
@admin_required
def list_users():
    query = AdminService.list_users(**_list_filters("active", "inactive", "customer", "seller", "admin"))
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


# --- User Addresses ---
@admin_bp.route("/users/<user_id>/addresses")
@admin_required
def list_user_addresses(user_id):
    addrs = UserService.list_addresses(user_id)
    return jsonify(addresses_schema.dump(addrs))


@admin_bp.route("/users/<user_id>/addresses", methods=["POST"])
@admin_required
def create_user_address(user_id):
    data = address_schema.load(request.get_json())
    addr = UserService.add_address(user_id, data)
    return jsonify(address_schema.dump(addr)), 201


@admin_bp.route("/users/<user_id>/addresses/<address_id>", methods=["PUT"])
@admin_required
def update_user_address(user_id, address_id):
    data = address_schema.load(request.get_json(), partial=True)
    addr = UserService.update_address(user_id, address_id, data)
    return jsonify(address_schema.dump(addr))


@admin_bp.route("/users/<user_id>/addresses/<address_id>", methods=["DELETE"])
@admin_required
def delete_user_address(user_id, address_id):
    UserService.delete_address(user_id, address_id)
    return jsonify({"message": "Address deleted"})


# --- Products ---
@admin_bp.route("/products")
@admin_required
def list_products():
    query = AdminService.list_all_products(**_list_filters("active", "inactive", "featured"))
    return jsonify(paginate(query, AdminProductSchema(many=True)))


@admin_bp.route("/products/<product_id>")
@admin_required
def get_product(product_id):
    product = AdminService.get_product(product_id)
    return jsonify(AdminProductSchema().dump(product))


@admin_bp.route("/products/<product_id>", methods=["PUT"])
@admin_required
def update_product(product_id):
    data = AdminUpdateProductSchema().load(request.get_json(), partial=True)
    product = AdminService.update_product(product_id, data)
    return jsonify(AdminProductSchema().dump(product))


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
    query = AdminService.list_all_orders(
        **_list_filters("pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded")
    )
    return jsonify(paginate(query, AdminOrderSchema(many=True)))


@admin_bp.route("/orders/<order_id>/status", methods=["PUT"])
@admin_required
def update_order_status(order_id):
    status = (request.get_json(silent=True) or {}).get("status")
    order = AdminService.update_order_status(order_id, status)
    return jsonify(AdminOrderSchema().dump(order))


# --- Stores ---
@admin_bp.route("/stores")
@admin_required
def list_stores():
    query = AdminService.list_all_stores(**_list_filters("active", "inactive"))
    return jsonify(paginate(query, AdminStoreSchema(many=True)))


@admin_bp.route("/stores/<store_id>")
@admin_required
def get_store(store_id):
    store = AdminService.get_store(store_id)
    return jsonify(AdminStoreSchema().dump(store))


@admin_bp.route("/stores/<store_id>", methods=["PUT"])
@admin_required
def update_store(store_id):
    data = AdminUpdateStoreSchema().load(request.get_json(), partial=True)
    store = AdminService.update_store(store_id, data)
    return jsonify(AdminStoreSchema().dump(store))


@admin_bp.route("/stores/<store_id>/toggle", methods=["POST"])
@admin_required
def toggle_store(store_id):
    store = AdminService.toggle_store(store_id)
    return jsonify(AdminStoreSchema().dump(store))


# --- Sellers ---
@admin_bp.route("/sellers")
@admin_required
def list_sellers():
    query = AdminService.list_sellers(**_list_filters("approved", "pending"))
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


# --- Payment Methods ---
@admin_bp.route("/payment-methods")
@admin_required
def list_payment_methods():
    query = AdminService.list_payment_methods()
    return jsonify(paginate(query, AdminPaymentMethodSchema(many=True)))


@admin_bp.route("/payment-methods", methods=["POST"])
@admin_required
def create_payment_method():
    data = AdminCreatePaymentMethodSchema().load(request.get_json())
    pm = AdminService.create_payment_method(data)
    return jsonify(AdminPaymentMethodSchema().dump(pm)), 201


@admin_bp.route("/payment-methods/<pm_id>", methods=["PUT"])
@admin_required
def update_payment_method(pm_id):
    data = AdminCreatePaymentMethodSchema().load(request.get_json(), partial=True)
    pm = AdminService.update_payment_method(pm_id, data)
    return jsonify(AdminPaymentMethodSchema().dump(pm))


@admin_bp.route("/payment-methods/<pm_id>", methods=["DELETE"])
@admin_required
def delete_payment_method(pm_id):
    AdminService.delete_payment_method(pm_id)
    return jsonify({"message": "Payment method deactivated"})


# --- Shipping Methods ---
@admin_bp.route("/shipping-methods")
@admin_required
def list_shipping_methods():
    query = AdminService.list_shipping_methods()
    return jsonify(paginate(query, AdminShippingMethodSchema(many=True)))


@admin_bp.route("/shipping-methods", methods=["POST"])
@admin_required
def create_shipping_method():
    data = AdminCreateShippingMethodSchema().load(request.get_json())
    sm = AdminService.create_shipping_method(data)
    return jsonify(AdminShippingMethodSchema().dump(sm)), 201


@admin_bp.route("/shipping-methods/<sm_id>", methods=["PUT"])
@admin_required
def update_shipping_method(sm_id):
    data = AdminCreateShippingMethodSchema().load(request.get_json(), partial=True)
    sm = AdminService.update_shipping_method(sm_id, data)
    return jsonify(AdminShippingMethodSchema().dump(sm))


@admin_bp.route("/stores/<store_id>/shipping", methods=["GET"])
@admin_required
def get_store_shipping(store_id):
    return jsonify(AdminService.get_store_shipping(store_id))


@admin_bp.route("/stores/<store_id>/shipping", methods=["PUT"])
@admin_required
def set_store_shipping(store_id):
    from app.admin.schemas import StoreShippingConfigSchema

    data = StoreShippingConfigSchema().load(request.get_json(silent=True) or {})
    return jsonify(AdminService.set_store_shipping(store_id, data["methods"]))


@admin_bp.route("/shipping-methods/<sm_id>", methods=["DELETE"])
@admin_required
def delete_shipping_method(sm_id):
    AdminService.delete_shipping_method(sm_id)
    return jsonify({"message": "Shipping method deactivated"})


# --- Shipping Zones ---
@admin_bp.route("/shipping-methods/<sm_id>/zones")
@admin_required
def get_shipping_zones(sm_id):
    zones = AdminService.get_shipping_method_zones(sm_id)
    return jsonify(zones)


@admin_bp.route("/shipping-methods/<sm_id>/zones", methods=["PUT"])
@admin_required
def update_shipping_zones(sm_id):
    zones = AdminShippingZoneSchema(many=True).load(request.get_json())
    sm = AdminService.update_shipping_method_zones(sm_id, zones)
    return jsonify(AdminShippingMethodSchema().dump(sm))


# --- Countries ---
@admin_bp.route("/countries")
@admin_required
def list_countries():
    query = AdminService.list_countries()
    return jsonify(paginate(query, AdminCountrySchema(many=True)))


@admin_bp.route("/countries", methods=["POST"])
@admin_required
def create_country():
    data = AdminCountrySchema().load(request.get_json())
    country = AdminService.create_country(data)
    return jsonify(AdminCountrySchema().dump(country)), 201


@admin_bp.route("/countries/<country_id>")
@admin_required
def get_country(country_id):
    country = AdminService.get_country(country_id)
    return jsonify(AdminCountrySchema().dump(country))


@admin_bp.route("/countries/<country_id>", methods=["PUT"])
@admin_required
def update_country(country_id):
    data = AdminCountrySchema().load(request.get_json(), partial=True)
    country = AdminService.update_country(country_id, data)
    return jsonify(AdminCountrySchema().dump(country))


@admin_bp.route("/countries/<country_id>", methods=["DELETE"])
@admin_required
def delete_country(country_id):
    AdminService.delete_country(country_id)
    return jsonify({"message": "Country deleted"})


# --- Provinces ---
@admin_bp.route("/provinces")
@admin_required
def list_provinces():
    country_id = request.args.get("country_id")
    query = AdminService.list_provinces(country_id)
    return jsonify(paginate(query, AdminProvinceSchema(many=True)))


@admin_bp.route("/provinces", methods=["POST"])
@admin_required
def create_province():
    data = AdminProvinceSchema().load(request.get_json())
    province = AdminService.create_province(data)
    return jsonify(AdminProvinceSchema().dump(province)), 201


@admin_bp.route("/provinces/<province_id>")
@admin_required
def get_province(province_id):
    province = AdminService.get_province(province_id)
    return jsonify(AdminProvinceSchema().dump(province))


@admin_bp.route("/provinces/<province_id>", methods=["PUT"])
@admin_required
def update_province(province_id):
    data = AdminProvinceSchema().load(request.get_json(), partial=True)
    province = AdminService.update_province(province_id, data)
    return jsonify(AdminProvinceSchema().dump(province))


@admin_bp.route("/provinces/<province_id>", methods=["DELETE"])
@admin_required
def delete_province(province_id):
    AdminService.delete_province(province_id)
    return jsonify({"message": "Province deleted"})
