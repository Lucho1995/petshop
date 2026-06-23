from app.extensions import db
from app.products.models import Product, ProductVariant, ProductImage, Category
from app.stores.models import Store
from app.shared.errors import NotFoundError, ForbiddenError
from app.shared.utils import slugify


class ProductService:
    @staticmethod
    def create_product(user_id: str, data: dict) -> Product:
        store = Store.get_by_id(data["store_id"])
        if not store:
            raise NotFoundError("Store not found")
        if store.seller.user_id != user_id:
            raise ForbiddenError("Not your store")

        slug = slugify(data["name"])

        product = Product(
            store_id=store.id,
            name=data["name"],
            slug=slug,
            description=data.get("description"),
            base_price=data["base_price"],
            currency=data.get("currency", "ARS"),
            pet_type=data.get("pet_type"),
            brand=data.get("brand"),
            weight=data.get("weight"),
            weight_unit=data.get("weight_unit", "kg"),
            is_featured=data.get("is_featured", False),
        )

        if "categories" in data:
            cats = Category.query.filter(Category.id.in_(data["categories"])).all()
            product.categories = cats

        product.save()
        return product

    @staticmethod
    def get_product(product_id: str) -> Product:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        return product

    @staticmethod
    def list_products(filters: dict = None):
        query = Product.query.filter_by(is_active=True)
        if filters:
            if filters.get("pet_type"):
                query = query.filter_by(pet_type=filters["pet_type"])
            if filters.get("brand"):
                query = query.filter_by(brand=filters["brand"])
            if filters.get("store_id"):
                query = query.filter_by(store_id=filters["store_id"])
            if filters.get("category_id"):
                query = query.filter(Product.categories.any(Category.id == filters["category_id"]))
            if filters.get("search"):
                search = f"%{filters['search']}%"
                query = query.filter(
                    db.or_(
                        Product.name.ilike(search),
                        Product.description.ilike(search),
                        Product.brand.ilike(search),
                    )
                )
            if filters.get("min_price"):
                query = query.filter(Product.base_price >= filters["min_price"])
            if filters.get("max_price"):
                query = query.filter(Product.base_price <= filters["max_price"])
        return query.order_by(Product.created_at.desc())

    @staticmethod
    def list_featured_products(limit: int = 10):
        return (
            Product.query.filter_by(is_active=True, is_featured=True)
            .order_by(Product.created_at.desc())
            .limit(limit)
            .all()
        )

    @staticmethod
    def update_product(user_id: str, product_id: str, data: dict) -> Product:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        if product.store.seller.user_id != user_id:
            raise ForbiddenError("Not your product")

        updatable = ("name", "description", "base_price", "currency", "pet_type", "brand", "weight", "weight_unit", "is_featured")
        for key in updatable:
            if key in data:
                setattr(product, key, data[key])

        if "categories" in data:
            cats = Category.query.filter(Category.id.in_(data["categories"])).all()
            product.categories = cats

        product.save()
        return product

    @staticmethod
    def delete_product(user_id: str, product_id: str) -> None:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        if product.store.seller.user_id != user_id:
            raise ForbiddenError("Not your product")
        product.is_active = False
        product.save()

    @staticmethod
    def add_variant(user_id: str, product_id: str, data: dict) -> ProductVariant:
        product = Product.get_by_id(product_id)
        if not product:
            raise NotFoundError("Product not found")
        if product.store.seller.user_id != user_id:
            raise ForbiddenError("Not your product")

        variant = ProductVariant(
            product_id=product.id,
            sku=data["sku"],
            name=data["name"],
            price=data["price"],
            attributes=data.get("attributes", {}),
        )
        variant.save()
        return variant


class CategoryService:
    @staticmethod
    def create_category(data: dict) -> Category:
        slug = slugify(data["name"])
        category = Category(
            name=data["name"],
            slug=slug,
            description=data.get("description"),
            parent_id=data.get("parent_id"),
        )
        category.save()
        return category

    @staticmethod
    def list_categories():
        return Category.query.filter_by(parent_id=None).all()

    @staticmethod
    def get_category(category_id: str) -> Category:
        cat = Category.get_by_id(category_id)
        if not cat:
            raise NotFoundError("Category not found")
        return cat
