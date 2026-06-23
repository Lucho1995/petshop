from sqlalchemy import func

from app.extensions import db
from app.auth.models import User, Role
from app.products.models import Product
from app.orders.models import Order
from app.stores.models import Store
from app.sellers.models import Seller
from app.checkout.models import PaymentMethod, ShippingMethod
from app.locations.models import Country, Province
from app.shared.errors import NotFoundError


class AdminService:
    @staticmethod
    def dashboard_stats() -> dict:
        total_users = db.session.query(func.count(User.id)).scalar()
        total_products = db.session.query(func.count(Product.id)).filter(Product.is_active == True).scalar()
        total_orders = db.session.query(func.count(Order.id)).scalar()
        total_stores = db.session.query(func.count(Store.id)).filter(Store.is_active == True).scalar()
        total_sellers = db.session.query(func.count(Seller.id)).scalar()
        pending_sellers = db.session.query(func.count(Seller.id)).filter(Seller.is_approved == False).scalar()

        revenue = db.session.query(func.coalesce(func.sum(Order.total), 0)).filter(
            Order.status.in_(["confirmed", "processing", "shipped", "delivered"])
        ).scalar()

        recent_orders = Order.query.order_by(Order.created_at.desc()).limit(5).all()

        orders_by_status = dict(
            db.session.query(Order.status, func.count(Order.id))
            .group_by(Order.status)
            .all()
        )

        return {
            "total_users": total_users,
            "total_products": total_products,
            "total_orders": total_orders,
            "total_stores": total_stores,
            "total_sellers": total_sellers,
            "pending_sellers": pending_sellers,
            "revenue": float(revenue),
            "recent_orders": recent_orders,
            "orders_by_status": orders_by_status,
        }

    # --- Users ---
    @staticmethod
    def list_users():
        return User.query.order_by(User.created_at.desc())

    @staticmethod
    def get_user(user_id: str) -> User:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        return user

    @staticmethod
    def update_user(user_id: str, data: dict) -> User:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        for key in ("first_name", "last_name", "phone", "is_active", "is_verified"):
            if key in data:
                setattr(user, key, data[key])

        if "role" in data:
            role = Role.query.filter_by(name=data["role"]).first()
            if role:
                user.role_id = role.id

        user.save()
        return user

    @staticmethod
    def delete_user(user_id: str) -> None:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        user.is_active = False
        user.save()

    # --- Products ---
    @staticmethod
    def list_all_products():
        return Product.query.order_by(Product.created_at.desc())

    @staticmethod
    def get_product(product_id: str) -> Product:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        return product

    @staticmethod
    def update_product(product_id: str, data: dict) -> Product:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        for key, value in data.items():
            if hasattr(product, key):
                setattr(product, key, value)
        product.save()
        return product

    @staticmethod
    def toggle_product(product_id: str) -> Product:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        product.is_active = not product.is_active
        product.save()
        return product

    @staticmethod
    def feature_product(product_id: str) -> Product:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        product.is_featured = not product.is_featured
        product.save()
        return product

    # --- Orders ---
    @staticmethod
    def list_all_orders():
        return Order.query.order_by(Order.created_at.desc())

    @staticmethod
    def update_order_status(order_id: str, status: str) -> Order:
        from app.orders.services import OrderService
        return OrderService.update_status(order_id, status)

    # --- Stores ---
    @staticmethod
    def list_all_stores():
        return Store.query.order_by(Store.created_at.desc())

    @staticmethod
    def get_store(store_id: str) -> Store:
        store = Store.get_by_id(store_id)
        if not store:
            raise NotFoundError("Store not found")
        return store

    @staticmethod
    def update_store(store_id: str, data: dict) -> Store:
        store = Store.get_by_id(store_id)
        if not store:
            raise NotFoundError("Store not found")
        for key, value in data.items():
            if hasattr(store, key):
                setattr(store, key, value)
        store.save()
        return store

    @staticmethod
    def toggle_store(store_id: str) -> Store:
        store = Store.get_by_id(store_id)
        if not store:
            raise NotFoundError("Store not found")
        store.is_active = not store.is_active
        store.save()
        return store

    # --- Sellers ---
    @staticmethod
    def list_sellers():
        return Seller.query.order_by(Seller.created_at.desc())

    @staticmethod
    def approve_seller(seller_id: str) -> Seller:
        seller = Seller.get_by_id(seller_id)
        if not seller:
            raise NotFoundError("Seller not found")
        seller.is_approved = True
        seller.save()
        return seller

    @staticmethod
    def reject_seller(seller_id: str) -> Seller:
        seller = Seller.get_by_id(seller_id)
        if not seller:
            raise NotFoundError("Seller not found")
        seller.is_approved = False
        seller.save()
        return seller

    # --- Payment Methods ---
    @staticmethod
    def list_payment_methods():
        return PaymentMethod.query.order_by(PaymentMethod.sort_order, PaymentMethod.created_at.desc())

    @staticmethod
    def create_payment_method(data: dict) -> PaymentMethod:
        pm = PaymentMethod(**data)
        pm.save()
        return pm

    @staticmethod
    def update_payment_method(pm_id: str, data: dict) -> PaymentMethod:
        pm = PaymentMethod.get_by_id(pm_id)
        if not pm:
            raise NotFoundError("Payment method not found")
        for key, value in data.items():
            if hasattr(pm, key):
                setattr(pm, key, value)
        pm.save()
        return pm

    @staticmethod
    def delete_payment_method(pm_id: str) -> None:
        pm = PaymentMethod.get_by_id(pm_id)
        if not pm:
            raise NotFoundError("Payment method not found")
        pm.is_active = False
        pm.save()

    # --- Shipping Methods ---
    @staticmethod
    def list_shipping_methods():
        return ShippingMethod.query.order_by(ShippingMethod.sort_order, ShippingMethod.created_at.desc())

    @staticmethod
    def create_shipping_method(data: dict) -> ShippingMethod:
        sm = ShippingMethod(**data)
        sm.save()
        return sm

    @staticmethod
    def update_shipping_method(sm_id: str, data: dict) -> ShippingMethod:
        sm = ShippingMethod.get_by_id(sm_id)
        if not sm:
            raise NotFoundError("Shipping method not found")
        for key, value in data.items():
            if hasattr(sm, key):
                setattr(sm, key, value)
        sm.save()
        return sm

    @staticmethod
    def delete_shipping_method(sm_id: str) -> None:
        sm = ShippingMethod.get_by_id(sm_id)
        if not sm:
            raise NotFoundError("Shipping method not found")
        sm.is_active = False
        sm.save()

    # --- Shipping Zones ---
    @staticmethod
    def get_shipping_method_zones(sm_id: str) -> list:
        sm = ShippingMethod.get_by_id(sm_id)
        if not sm:
            raise NotFoundError("Shipping method not found")
        return sm.zones or []

    @staticmethod
    def update_shipping_method_zones(sm_id: str, zones: list) -> ShippingMethod:
        sm = ShippingMethod.get_by_id(sm_id)
        if not sm:
            raise NotFoundError("Shipping method not found")
        sm.zones = zones
        sm.save()
        return sm

    # --- Countries ---
    @staticmethod
    def list_countries():
        return Country.query.order_by(Country.name)

    @staticmethod
    def get_country(country_id: str) -> Country:
        country = Country.get_by_id(country_id)
        if not country:
            raise NotFoundError("Country not found")
        return country

    @staticmethod
    def create_country(data: dict) -> Country:
        country = Country(**data)
        country.save()
        return country

    @staticmethod
    def update_country(country_id: str, data: dict) -> Country:
        country = Country.get_by_id(country_id)
        if not country:
            raise NotFoundError("Country not found")
        for key, value in data.items():
            if hasattr(country, key):
                setattr(country, key, value)
        country.save()
        return country

    @staticmethod
    def delete_country(country_id: str) -> None:
        country = Country.get_by_id(country_id)
        if not country:
            raise NotFoundError("Country not found")
        country.delete()

    # --- Provinces ---
    @staticmethod
    def list_provinces(country_id: str = None):
        query = Province.query
        if country_id:
            query = query.filter_by(country_id=country_id)
        return query.order_by(Province.name)

    @staticmethod
    def get_province(province_id: str) -> Province:
        province = Province.get_by_id(province_id)
        if not province:
            raise NotFoundError("Province not found")
        return province

    @staticmethod
    def create_province(data: dict) -> Province:
        province = Province(**data)
        province.save()
        return province

    @staticmethod
    def update_province(province_id: str, data: dict) -> Province:
        province = Province.get_by_id(province_id)
        if not province:
            raise NotFoundError("Province not found")
        for key, value in data.items():
            if hasattr(province, key):
                setattr(province, key, value)
        province.save()
        return province

    @staticmethod
    def delete_province(province_id: str) -> None:
        province = Province.get_by_id(province_id)
        if not province:
            raise NotFoundError("Province not found")
        province.delete()
