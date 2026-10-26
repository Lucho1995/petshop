from sqlalchemy import func

from app.extensions import db
from app.auth.models import User, Role
from app.products.models import Product
from app.orders.models import Order
from app.stores.models import Store
from app.sellers.models import Seller
from app.checkout.models import PaymentMethod, ShippingMethod
from app.locations.models import Country, Province
from app.shared.errors import AppError, NotFoundError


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
            **AdminService._sales_by_day(),
            **AdminService._appointment_stats(),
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

    @staticmethod
    def _sales_by_day(days: int = 14) -> dict:
        """Orders and paid revenue per clinic-local day for the last `days` days."""
        from datetime import datetime, timedelta, timezone
        from zoneinfo import ZoneInfo
        from flask import current_app

        tz = ZoneInfo(current_app.config["CLINIC_TIMEZONE"])
        today = datetime.now(timezone.utc).astimezone(tz).date()
        first = today - timedelta(days=days - 1)
        since = datetime.combine(first, datetime.min.time(), tzinfo=tz).astimezone(timezone.utc)

        buckets = {first + timedelta(days=i): {"orders": 0, "revenue": 0.0} for i in range(days)}
        paid = {"confirmed", "processing", "shipped", "delivered"}
        rows = db.session.query(Order.created_at, Order.total, Order.status).filter(Order.created_at >= since)
        for created_at, total, status in rows:
            if created_at.tzinfo is None:  # SQLite returns naive UTC
                created_at = created_at.replace(tzinfo=timezone.utc)
            day = created_at.astimezone(tz).date()
            if day in buckets:
                buckets[day]["orders"] += 1
                if status in paid:
                    buckets[day]["revenue"] += float(total)
        return {
            "sales_by_day": [
                {"date": d.isoformat(), "orders": v["orders"], "revenue": round(v["revenue"], 2)}
                for d, v in buckets.items()
            ]
        }

    @staticmethod
    def _appointment_stats() -> dict:
        from app.appointments.models import Appointment
        from app.appointments.services import local_day_bounds, now_utc, clinic_tz

        start, end = local_day_bounds(now_utc().astimezone(clinic_tz()).date())
        confirmed = Appointment.query.filter(Appointment.status == Appointment.Status.CONFIRMED)
        return {
            "appointments_today": confirmed.filter(Appointment.start_at >= start, Appointment.start_at < end).count(),
            "appointments_upcoming": confirmed.filter(Appointment.start_at > now_utc()).count(),
        }

    # --- Users ---
    @staticmethod
    def list_users(search: str = "", status: str = ""):
        query = User.query
        if search:
            term = f"%{search}%"
            query = query.filter(
                User.email.ilike(term)
                | User.first_name.ilike(term)
                | User.last_name.ilike(term)
                | (User.first_name + " " + User.last_name).ilike(term)
            )
        if status in ("active", "inactive"):
            query = query.filter(User.is_active == (status == "active"))
        elif status:
            query = query.join(Role).filter(Role.name == status)
        return query.order_by(User.created_at.desc())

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
    def list_all_products(search: str = "", status: str = ""):
        query = Product.query
        if search:
            term = f"%{search}%"
            query = query.filter(Product.name.ilike(term) | Product.brand.ilike(term))
        if status in ("active", "inactive"):
            query = query.filter(Product.is_active == (status == "active"))
        elif status == "featured":
            query = query.filter(Product.is_featured.is_(True))
        return query.order_by(Product.created_at.desc())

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
    def list_all_orders(search: str = "", status: str = ""):
        query = Order.query
        if search:
            term = f"%{search}%"
            query = query.join(User, Order.user_id == User.id).filter(
                Order.order_number.ilike(term) | User.email.ilike(term) | User.first_name.ilike(term) | User.last_name.ilike(term)
            )
        if status:
            query = query.filter(Order.status == status)
        return query.order_by(Order.created_at.desc())

    @staticmethod
    def update_order_status(order_id: str, status: str) -> Order:
        from app.orders.services import OrderService
        return OrderService.update_status(order_id, status)

    # --- Stores ---
    @staticmethod
    def list_all_stores(search: str = "", status: str = ""):
        query = Store.query
        if search:
            query = query.filter(Store.name.ilike(f"%{search}%"))
        if status:
            query = query.filter(Store.is_active == (status == "active"))
        return query.order_by(Store.created_at.desc())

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
    def list_sellers(search: str = "", status: str = ""):
        query = Seller.query
        if search:
            term = f"%{search}%"
            query = query.join(User, Seller.user_id == User.id).filter(
                Seller.business_name.ilike(term) | User.email.ilike(term) | User.first_name.ilike(term) | User.last_name.ilike(term) | Seller.tax_id.ilike(term)
            )
        if status:
            query = query.filter(Seller.is_approved == (status == "approved"))
        return query.order_by(Seller.created_at.desc())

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
    def _check_payment_account(data: dict, current: PaymentMethod | None = None) -> None:
        """The charging account must belong to the method's gateway; manual methods have none."""
        from app.payments.models import PaymentGatewayAccount

        provider = data.get("provider", current.provider if current else "manual")
        account_id = data.get("account_id", current.account_id if current else None)
        if provider == "manual":
            data["account_id"] = None
        elif account_id:
            acc = db.session.get(PaymentGatewayAccount, account_id)
            if not acc or acc.gateway != provider:
                raise AppError("The account doesn't belong to that gateway", 422, {"account_id": ["Invalid account"]})

    @staticmethod
    def create_payment_method(data: dict) -> PaymentMethod:
        AdminService._check_payment_account(data)
        pm = PaymentMethod(**data)
        pm.save()
        return pm

    @staticmethod
    def update_payment_method(pm_id: str, data: dict) -> PaymentMethod:
        pm = PaymentMethod.get_by_id(pm_id)
        if not pm:
            raise NotFoundError("Payment method not found")
        AdminService._check_payment_account(data, pm)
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
    def _check_shipping_provider(data: dict, current: ShippingMethod | None = None) -> None:
        """Provider must exist, support the delivery type, and the connection must be for it."""
        from app.shipping.carriers.registry import get_carrier_class
        from app.shipping.models import CarrierAccount

        provider = data.get("provider", current.provider if current else "flat_rate")
        delivery = data.get("delivery_type", current.delivery_type if current else "home")
        try:
            cls = get_carrier_class(provider)
        except KeyError:
            raise AppError("Unknown carrier", 422, {"provider": ["Unknown carrier"]})
        if delivery not in cls.delivery_types:
            raise AppError("This provider doesn't offer that delivery type", 422, {"delivery_type": ["Not supported"]})
        account_id = data.get("account_id", current.account_id if current else None)
        if account_id:
            acc = db.session.get(CarrierAccount, account_id)
            if not acc or acc.carrier != provider:
                raise AppError("The connection doesn't match the provider", 422, {"account_id": ["Invalid connection"]})
        if not cls.requires_account:
            data["account_id"] = None
        if "provider" in data and provider in ("andreani", "correo_argentino", "oca"):
            data["carrier"] = provider

    @staticmethod
    def create_shipping_method(data: dict) -> ShippingMethod:
        AdminService._check_shipping_provider(data)
        sm = ShippingMethod(**data)
        sm.save()
        return sm

    @staticmethod
    def update_shipping_method(sm_id: str, data: dict) -> ShippingMethod:
        sm = ShippingMethod.get_by_id(sm_id)
        if not sm:
            raise NotFoundError("Shipping method not found")
        AdminService._check_shipping_provider(data, sm)
        for key, value in data.items():
            if hasattr(sm, key):
                setattr(sm, key, value)
        sm.save()
        return sm

    # --- Store shipping (which methods each store works with) ---
    @staticmethod
    def get_store_shipping(store_id: str) -> dict:
        from app.checkout.models import StoreShippingMethod
        from app.shipping.models import CarrierAccount

        store = AdminService.get_store(store_id)
        links = {l.shipping_method_id: l for l in StoreShippingMethod.query.filter_by(store_id=store.id)}
        methods = ShippingMethod.query.filter_by(is_active=True).order_by(ShippingMethod.sort_order).all()
        accounts = CarrierAccount.query.filter(
            CarrierAccount.is_active.is_(True),
            (CarrierAccount.store_id.is_(None)) | (CarrierAccount.store_id == store.id),
        ).all()
        return {
            "configured": bool(links),
            "methods": [{
                "shipping_method_id": m.id, "name": m.name, "provider": m.provider, "delivery_type": m.delivery_type,
                "default_account_id": m.account_id,
                "enabled": m.id in links and links[m.id].is_active,
                "account_id": links[m.id].account_id if m.id in links else None,
            } for m in methods],
            "accounts": [{"id": a.id, "name": a.name, "provider": a.carrier, "environment": a.environment,
                          "store_id": a.store_id} for a in accounts],
        }

    @staticmethod
    def set_store_shipping(store_id: str, links: list[dict]) -> dict:
        """Replace the store's methods. Each may use the store's own connection."""
        from app.checkout.models import StoreShippingMethod
        from app.shipping.models import CarrierAccount

        store = AdminService.get_store(store_id)
        seen = set()
        for link in links:
            method = ShippingMethod.get_by_id(link["shipping_method_id"])
            if not method or link["shipping_method_id"] in seen:
                raise AppError("Invalid shipping method", 422, {"methods": ["Invalid method"]})
            seen.add(method.id)
            if link.get("account_id"):
                acc = db.session.get(CarrierAccount, link["account_id"])
                if (not acc or acc.carrier != method.provider
                        or acc.store_id not in (None, store.id)):
                    raise AppError("The connection doesn't match the method", 422, {"methods": ["Invalid connection"]})
        StoreShippingMethod.query.filter_by(store_id=store.id).delete()
        for link in links:
            db.session.add(StoreShippingMethod(store_id=store.id, shipping_method_id=link["shipping_method_id"],
                                               account_id=link.get("account_id")))
        db.session.commit()
        return AdminService.get_store_shipping(store.id)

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
