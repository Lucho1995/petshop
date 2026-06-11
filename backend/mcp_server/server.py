"""
PetShop MCP Server
==================
Exposes PetShop admin operations and database inspection as MCP tools.
Run with:  python -m mcp_server.server
"""
import json
import os
import sys
from decimal import Decimal
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from mcp.server.fastmcp import FastMCP

from app import create_app
from app.extensions import db

mcp = FastMCP(
    "PetShop Admin",
    instructions=(
        "MCP server for PetShop marketplace administration. "
        "Provides tools to view dashboard stats, manage users/products/orders/stores/sellers, "
        "and inspect the database directly. All mutating operations follow existing business logic."
    ),
)

_app = create_app(os.getenv("FLASK_ENV", "development"))


def _json(obj: object) -> str:
    """Serialize to JSON handling Decimal & datetime."""
    def _default(o):
        if isinstance(o, Decimal):
            return str(o)
        if isinstance(o, datetime):
            return o.isoformat()
        return str(o)
    return json.dumps(obj, default=_default, ensure_ascii=False, indent=2)


# ═══════════════════════════════════════════════════════════════════════
#  Dashboard
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def dashboard_stats() -> str:
    """Get PetShop dashboard statistics: users, products, orders, stores, sellers, revenue, and orders grouped by status."""
    with _app.app_context():
        from app.admin.services import AdminService
        stats = AdminService.dashboard_stats()
        stats["recent_orders"] = [
            {
                "id": o.id,
                "order_number": o.order_number,
                "status": o.status,
                "total": str(o.total),
            }
            for o in stats.get("recent_orders", [])
        ]
        return _json(stats)


# ═══════════════════════════════════════════════════════════════════════
#  Users
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_users(page: int = 1, per_page: int = 20) -> str:
    """List all registered users with pagination."""
    with _app.app_context():
        from app.auth.models import User
        pagination = (
            User.query.order_by(User.created_at.desc())
            .paginate(page=page, per_page=per_page, error_out=False)
        )
        users = [
            {
                "id": u.id,
                "email": u.email,
                "first_name": u.first_name,
                "last_name": u.last_name,
                "phone": u.phone,
                "is_active": u.is_active,
                "is_verified": u.is_verified,
                "role": u.role.name if u.role else None,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in pagination.items
        ]
        return _json({"users": users, "total": pagination.total, "page": page, "pages": pagination.pages})


@mcp.tool()
def get_user(user_id: str) -> str:
    """Get detailed info for a specific user by ID."""
    with _app.app_context():
        from app.auth.models import User
        user = User.get_by_id(user_id)
        if not user:
            return _json({"error": "User not found"})
        return _json({
            "id": user.id,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "phone": user.phone,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
            "role": user.role.name if user.role else None,
            "created_at": user.created_at.isoformat() if user.created_at else None,
        })


@mcp.tool()
def update_user(
    user_id: str,
    first_name: str = "",
    last_name: str = "",
    phone: str = "",
    is_active: bool = None,
    is_verified: bool = None,
    role: str = "",
) -> str:
    """Update a user's profile fields or role. Only non-empty / non-None fields are applied."""
    with _app.app_context():
        from app.admin.services import AdminService
        data: dict = {}
        if first_name:
            data["first_name"] = first_name
        if last_name:
            data["last_name"] = last_name
        if phone:
            data["phone"] = phone
        if is_active is not None:
            data["is_active"] = is_active
        if is_verified is not None:
            data["is_verified"] = is_verified
        if role:
            data["role"] = role
        try:
            user = AdminService.update_user(user_id, data)
            return _json({"message": "User updated", "id": user.id, "email": user.email})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def deactivate_user(user_id: str) -> str:
    """Deactivate (soft-delete) a user by ID."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            AdminService.delete_user(user_id)
            return _json({"message": "User deactivated", "id": user_id})
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Products
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_products(page: int = 1, per_page: int = 20) -> str:
    """List all products with pagination, including store name and status."""
    with _app.app_context():
        from app.products.models import Product
        pagination = (
            Product.query.order_by(Product.created_at.desc())
            .paginate(page=page, per_page=per_page, error_out=False)
        )
        products = [
            {
                "id": p.id,
                "name": p.name,
                "slug": p.slug,
                "base_price": str(p.base_price),
                "pet_type": p.pet_type,
                "brand": p.brand,
                "is_active": p.is_active,
                "is_featured": p.is_featured,
                "store": p.store.name if p.store else None,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in pagination.items
        ]
        return _json({"products": products, "total": pagination.total, "page": page, "pages": pagination.pages})


@mcp.tool()
def search_products(query: str, pet_type: str = "", brand: str = "") -> str:
    """Search products by name. Optionally filter by pet_type or brand."""
    with _app.app_context():
        from app.products.models import Product
        q = Product.query.filter(Product.name.ilike(f"%{query}%"))
        if pet_type:
            q = q.filter(Product.pet_type == pet_type)
        if brand:
            q = q.filter(Product.brand.ilike(f"%{brand}%"))
        results = q.limit(50).all()
        products = [
            {
                "id": p.id,
                "name": p.name,
                "base_price": str(p.base_price),
                "pet_type": p.pet_type,
                "brand": p.brand,
                "is_active": p.is_active,
                "store": p.store.name if p.store else None,
            }
            for p in results
        ]
        return _json({"products": products, "count": len(products)})


@mcp.tool()
def toggle_product(product_id: str) -> str:
    """Toggle a product's active status (activate ↔ deactivate)."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            product = AdminService.toggle_product(product_id)
            return _json({
                "message": f"Product {'activated' if product.is_active else 'deactivated'}",
                "id": product.id,
                "name": product.name,
                "is_active": product.is_active,
            })
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def feature_product(product_id: str) -> str:
    """Toggle a product's featured status."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            product = AdminService.feature_product(product_id)
            return _json({
                "message": f"Product {'featured' if product.is_featured else 'unfeatured'}",
                "id": product.id,
                "name": product.name,
                "is_featured": product.is_featured,
            })
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Orders
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_orders(page: int = 1, per_page: int = 20, status: str = "") -> str:
    """List all orders with pagination. Optionally filter by status (pending, confirmed, processing, shipped, delivered, cancelled, refunded)."""
    with _app.app_context():
        from app.orders.models import Order
        q = Order.query
        if status:
            q = q.filter(Order.status == status)
        pagination = q.order_by(Order.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
        orders = [
            {
                "id": o.id,
                "order_number": o.order_number,
                "status": o.status,
                "subtotal": str(o.subtotal),
                "shipping_cost": str(o.shipping_cost),
                "discount_amount": str(o.discount_amount),
                "total": str(o.total),
                "currency": o.currency,
                "user_email": o.user.email if o.user else None,
                "user_name": o.user.full_name if o.user else None,
                "created_at": o.created_at.isoformat() if o.created_at else None,
            }
            for o in pagination.items
        ]
        return _json({"orders": orders, "total": pagination.total, "page": page, "pages": pagination.pages})


@mcp.tool()
def get_order(order_id: str) -> str:
    """Get full order details including line items."""
    with _app.app_context():
        from app.orders.models import Order
        order = Order.get_by_id(order_id)
        if not order:
            return _json({"error": "Order not found"})
        items = [
            {
                "product_name": item.product_name,
                "variant_name": item.variant_name,
                "sku": item.sku,
                "unit_price": str(item.unit_price),
                "quantity": item.quantity,
                "subtotal": str(item.subtotal),
            }
            for item in order.items
        ]
        return _json({
            "id": order.id,
            "order_number": order.order_number,
            "status": order.status,
            "subtotal": str(order.subtotal),
            "tax_amount": str(order.tax_amount),
            "shipping_cost": str(order.shipping_cost),
            "discount_amount": str(order.discount_amount),
            "total": str(order.total),
            "currency": order.currency,
            "coupon_code": order.coupon_code,
            "notes": order.notes,
            "user_email": order.user.email if order.user else None,
            "user_name": order.user.full_name if order.user else None,
            "items": items,
            "created_at": order.created_at.isoformat() if order.created_at else None,
        })


@mcp.tool()
def update_order_status(order_id: str, status: str) -> str:
    """Update an order's status. Valid: pending, confirmed, processing, shipped, delivered, cancelled, refunded."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            order = AdminService.update_order_status(order_id, status)
            return _json({"message": "Order status updated", "id": order.id, "order_number": order.order_number, "status": order.status})
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Stores
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_stores(page: int = 1, per_page: int = 20) -> str:
    """List all stores with pagination, including seller info."""
    with _app.app_context():
        from app.stores.models import Store
        pagination = (
            Store.query.order_by(Store.created_at.desc())
            .paginate(page=page, per_page=per_page, error_out=False)
        )
        stores = [
            {
                "id": s.id,
                "name": s.name,
                "slug": s.slug,
                "is_active": s.is_active,
                "seller_name": s.seller.user.full_name if s.seller and s.seller.user else None,
                "seller_business": s.seller.business_name if s.seller else None,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in pagination.items
        ]
        return _json({"stores": stores, "total": pagination.total, "page": page, "pages": pagination.pages})


@mcp.tool()
def toggle_store(store_id: str) -> str:
    """Toggle a store's active status (activate ↔ deactivate)."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            store = AdminService.toggle_store(store_id)
            return _json({
                "message": f"Store {'activated' if store.is_active else 'deactivated'}",
                "id": store.id,
                "name": store.name,
                "is_active": store.is_active,
            })
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Sellers
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_sellers(page: int = 1, per_page: int = 20, pending_only: bool = False) -> str:
    """List all sellers with pagination. Set pending_only=true to see only unapproved sellers."""
    with _app.app_context():
        from app.sellers.models import Seller
        q = Seller.query
        if pending_only:
            q = q.filter(Seller.is_approved == False)
        pagination = q.order_by(Seller.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
        sellers = [
            {
                "id": s.id,
                "business_name": s.business_name,
                "tax_id": s.tax_id,
                "is_approved": s.is_approved,
                "rating": s.rating,
                "total_sales": s.total_sales,
                "user_email": s.user.email if s.user else None,
                "user_name": s.user.full_name if s.user else None,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s in pagination.items
        ]
        return _json({"sellers": sellers, "total": pagination.total, "page": page, "pages": pagination.pages})


@mcp.tool()
def approve_seller(seller_id: str) -> str:
    """Approve a pending seller application."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            seller = AdminService.approve_seller(seller_id)
            return _json({"message": "Seller approved", "id": seller.id, "business_name": seller.business_name})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def reject_seller(seller_id: str) -> str:
    """Reject a seller application."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            seller = AdminService.reject_seller(seller_id)
            return _json({"message": "Seller rejected", "id": seller.id, "business_name": seller.business_name})
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Database Inspection
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def inspect_tables() -> str:
    """List all database tables with their column names and types."""
    with _app.app_context():
        from sqlalchemy import inspect as sa_inspect
        inspector = sa_inspect(db.engine)
        tables = {}
        for table_name in sorted(inspector.get_table_names()):
            columns = [
                {
                    "name": col["name"],
                    "type": str(col["type"]),
                    "nullable": col.get("nullable", True),
                }
                for col in inspector.get_columns(table_name)
            ]
            tables[table_name] = columns
        return _json(tables)


@mcp.tool()
def inspect_table(table_name: str) -> str:
    """Get detailed schema for a specific table: columns, primary keys, foreign keys, and indexes."""
    with _app.app_context():
        from sqlalchemy import inspect as sa_inspect
        inspector = sa_inspect(db.engine)
        if table_name not in inspector.get_table_names():
            return _json({"error": f"Table '{table_name}' not found"})

        columns = [
            {
                "name": col["name"],
                "type": str(col["type"]),
                "nullable": col.get("nullable", True),
                "default": str(col.get("default")) if col.get("default") else None,
            }
            for col in inspector.get_columns(table_name)
        ]
        pk = inspector.get_pk_constraint(table_name)
        fks = [
            {
                "columns": fk["constrained_columns"],
                "referred_table": fk["referred_table"],
                "referred_columns": fk["referred_columns"],
            }
            for fk in inspector.get_foreign_keys(table_name)
        ]
        indexes = [
            {"name": idx["name"], "columns": idx["column_names"], "unique": idx["unique"]}
            for idx in inspector.get_indexes(table_name)
        ]
        return _json({
            "table": table_name,
            "columns": columns,
            "primary_key": pk.get("constrained_columns", []),
            "foreign_keys": fks,
            "indexes": indexes,
        })


@mcp.tool()
def run_query(sql: str) -> str:
    """Run a read-only SQL query (SELECT only). Results are limited to 100 rows."""
    sql_stripped = sql.strip()
    if not sql_stripped.upper().startswith("SELECT"):
        return _json({"error": "Only SELECT queries are allowed for safety."})
    with _app.app_context():
        try:
            from sqlalchemy import text
            result = db.session.execute(text(sql_stripped))
            rows = [dict(row._mapping) for row in result.fetchmany(100)]
            return _json({"rows": rows, "count": len(rows)})
        except Exception as e:
            db.session.rollback()
            return _json({"error": str(e)})


@mcp.tool()
def count_records(table_name: str) -> str:
    """Count total records in a given table."""
    with _app.app_context():
        from sqlalchemy import inspect as sa_inspect, text
        inspector = sa_inspect(db.engine)
        if table_name not in inspector.get_table_names():
            return _json({"error": f"Table '{table_name}' not found"})
        try:
            result = db.session.execute(text(f'SELECT COUNT(*) AS total FROM "{table_name}"'))
            total = result.scalar()
            return _json({"table": table_name, "total": total})
        except Exception as e:
            db.session.rollback()
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Inventory helpers
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def low_stock_alerts(threshold: int = 5) -> str:
    """Find product variants with stock at or below the given threshold."""
    with _app.app_context():
        from sqlalchemy import text
        try:
            result = db.session.execute(text("""
                SELECT
                    pv.sku,
                    pv.name AS variant_name,
                    p.name  AS product_name,
                    s.name  AS store_name,
                    i.quantity
                FROM inventory i
                JOIN product_variants pv ON pv.id = i.variant_id
                JOIN products p           ON p.id  = pv.product_id
                JOIN stores s             ON s.id  = p.store_id
                WHERE i.quantity <= :threshold
                ORDER BY i.quantity ASC
                LIMIT 50
            """), {"threshold": threshold})
            rows = [dict(r._mapping) for r in result.fetchall()]
            return _json({"low_stock": rows, "count": len(rows), "threshold": threshold})
        except Exception as e:
            db.session.rollback()
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Payment Methods
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_payment_methods(page: int = 1, per_page: int = 50) -> str:
    """List all payment methods with their configuration."""
    with _app.app_context():
        from app.checkout.models import PaymentMethod
        pagination = (
            PaymentMethod.query.order_by(PaymentMethod.sort_order, PaymentMethod.created_at.desc())
            .paginate(page=page, per_page=per_page, error_out=False)
        )
        items = [
            {
                "id": pm.id,
                "code": pm.code,
                "name": pm.name,
                "description": pm.description,
                "provider": pm.provider,
                "is_active": pm.is_active,
                "sort_order": pm.sort_order,
                "min_amount": pm.min_amount,
                "max_amount": pm.max_amount,
                "surcharge_percent": pm.surcharge_percent,
                "installments_available": pm.installments_available,
                "created_at": pm.created_at,
            }
            for pm in pagination.items
        ]
        return _json({"items": items, "total": pagination.total, "page": page})


@mcp.tool()
def create_payment_method(
    code: str,
    name: str,
    provider: str,
    description: str = "",
    is_active: bool = True,
    sort_order: int = 0,
    min_amount: float = 0,
    max_amount: float = None,
    surcharge_percent: float = 0,
    installments_available: list = None,
) -> str:
    """Create a new payment method (e.g., mercadopago, stripe, transfer, cash)."""
    with _app.app_context():
        from app.admin.services import AdminService
        data = {
            "code": code,
            "name": name,
            "provider": provider,
            "description": description,
            "is_active": is_active,
            "sort_order": sort_order,
            "min_amount": min_amount,
            "max_amount": max_amount,
            "surcharge_percent": surcharge_percent,
            "installments_available": installments_available or [1],
        }
        try:
            pm = AdminService.create_payment_method(data)
            return _json({"message": "Payment method created", "id": pm.id, "code": pm.code})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def update_payment_method(payment_method_id: str, **kwargs) -> str:
    """Update a payment method. Pass any fields to update: name, description, provider, is_active, sort_order, min_amount, max_amount, surcharge_percent, installments_available."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            pm = AdminService.update_payment_method(payment_method_id, kwargs)
            return _json({"message": "Payment method updated", "id": pm.id, "code": pm.code})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def delete_payment_method(payment_method_id: str) -> str:
    """Deactivate (soft-delete) a payment method."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            AdminService.delete_payment_method(payment_method_id)
            return _json({"message": "Payment method deactivated", "id": payment_method_id})
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Shipping Methods
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def list_shipping_methods(page: int = 1, per_page: int = 50) -> str:
    """List all shipping methods with their configuration and zones."""
    with _app.app_context():
        from app.checkout.models import ShippingMethod
        pagination = (
            ShippingMethod.query.order_by(ShippingMethod.sort_order, ShippingMethod.created_at.desc())
            .paginate(page=page, per_page=per_page, error_out=False)
        )
        items = [
            {
                "id": sm.id,
                "code": sm.code,
                "name": sm.name,
                "description": sm.description,
                "carrier": sm.carrier,
                "is_active": sm.is_active,
                "sort_order": sm.sort_order,
                "base_cost": sm.base_cost,
                "free_shipping_threshold": sm.free_shipping_threshold,
                "estimated_days_min": sm.estimated_days_min,
                "estimated_days_max": sm.estimated_days_max,
                "max_weight_kg": sm.max_weight_kg,
                "zones": sm.zones,
                "created_at": sm.created_at,
            }
            for sm in pagination.items
        ]
        return _json({"items": items, "total": pagination.total, "page": page})


@mcp.tool()
def create_shipping_method(
    code: str,
    name: str,
    carrier: str,
    description: str = "",
    is_active: bool = True,
    sort_order: int = 0,
    base_cost: float = 0,
    free_shipping_threshold: float = None,
    estimated_days_min: int = 1,
    estimated_days_max: int = 5,
    max_weight_kg: float = None,
    zones: list = None,
) -> str:
    """Create a new shipping method (e.g., standard, express, pickup, same_day). Carriers: oca, andreani, correo_argentino, own."""
    with _app.app_context():
        from app.admin.services import AdminService
        data = {
            "code": code,
            "name": name,
            "carrier": carrier,
            "description": description,
            "is_active": is_active,
            "sort_order": sort_order,
            "base_cost": base_cost,
            "free_shipping_threshold": free_shipping_threshold,
            "estimated_days_min": estimated_days_min,
            "estimated_days_max": estimated_days_max,
            "max_weight_kg": max_weight_kg,
            "zones": zones or [],
        }
        try:
            sm = AdminService.create_shipping_method(data)
            return _json({"message": "Shipping method created", "id": sm.id, "code": sm.code})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def update_shipping_method(shipping_method_id: str, **kwargs) -> str:
    """Update a shipping method. Pass any fields to update: name, description, carrier, is_active, sort_order, base_cost, free_shipping_threshold, estimated_days_min, estimated_days_max, max_weight_kg, zones."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            sm = AdminService.update_shipping_method(shipping_method_id, kwargs)
            return _json({"message": "Shipping method updated", "id": sm.id, "code": sm.code})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def delete_shipping_method(shipping_method_id: str) -> str:
    """Deactivate (soft-delete) a shipping method."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            AdminService.delete_shipping_method(shipping_method_id)
            return _json({"message": "Shipping method deactivated", "id": shipping_method_id})
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Shipping Zones
# ═══════════════════════════════════════════════════════════════════════

@mcp.tool()
def get_shipping_zones(shipping_method_id: str) -> str:
    """Get zones configured for a specific shipping method."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            zones = AdminService.get_shipping_method_zones(shipping_method_id)
            return _json({"shipping_method_id": shipping_method_id, "zones": zones})
        except Exception as e:
            return _json({"error": str(e)})


@mcp.tool()
def update_shipping_zones(shipping_method_id: str, zones: list) -> str:
    """Update the zones for a shipping method. Each zone should have: name, states (list), zip_prefixes (list), extra_cost (float)."""
    with _app.app_context():
        from app.admin.services import AdminService
        try:
            sm = AdminService.update_shipping_method_zones(shipping_method_id, zones)
            return _json({"message": "Zones updated", "id": sm.id, "zones": sm.zones})
        except Exception as e:
            return _json({"error": str(e)})


# ═══════════════════════════════════════════════════════════════════════
#  Entry point
# ═══════════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    mcp.run()
