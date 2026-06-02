from app.sellers.models import Seller
from app.stores.models import Store
from app.shared.errors import NotFoundError, ForbiddenError
from app.shared.utils import slugify


class StoreService:
    @staticmethod
    def create_store(user_id: str, data: dict) -> Store:
        seller = Seller.query.filter_by(user_id=user_id).first()
        if not seller:
            raise ForbiddenError("Must be a seller to create a store")
        if not seller.is_approved:
            raise ForbiddenError("Seller is not approved yet")

        slug = slugify(data["name"])
        existing = Store.query.filter_by(slug=slug).first()
        if existing:
            slug = f"{slug}-{seller.id[:8]}"

        store = Store(
            seller_id=seller.id,
            name=data["name"],
            slug=slug,
            description=data.get("description"),
        )
        store.save()
        return store

    @staticmethod
    def get_store(store_id: str) -> Store:
        store = Store.get_by_id(store_id)
        if not store:
            raise NotFoundError("Store not found")
        return store

    @staticmethod
    def get_store_by_slug(slug: str) -> Store:
        store = Store.query.filter_by(slug=slug).first()
        if not store:
            raise NotFoundError("Store not found")
        return store

    @staticmethod
    def list_stores():
        return Store.query.filter_by(is_active=True)

    @staticmethod
    def update_store(user_id: str, store_id: str, data: dict) -> Store:
        store = Store.get_by_id(store_id)
        if not store:
            raise NotFoundError("Store not found")
        if store.seller.user_id != user_id:
            raise ForbiddenError("Not your store")

        for key in ("name", "description"):
            if key in data:
                setattr(store, key, data[key])

        store.save()
        return store

    @staticmethod
    def get_seller_stores(user_id: str):
        seller = Seller.query.filter_by(user_id=user_id).first()
        if not seller:
            raise NotFoundError("Seller profile not found")
        return seller.stores
