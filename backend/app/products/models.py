from app.extensions import db
from app.shared.base_model import BaseModel


product_categories = db.Table(
    "product_categories",
    db.Column("product_id", db.String(36), db.ForeignKey("products.id"), primary_key=True),
    db.Column("category_id", db.String(36), db.ForeignKey("categories.id"), primary_key=True),
)


class Category(BaseModel):
    __tablename__ = "categories"

    name = db.Column(db.String(100), nullable=False)
    slug = db.Column(db.String(100), unique=True, nullable=False, index=True)
    description = db.Column(db.Text)
    parent_id = db.Column(db.String(36), db.ForeignKey("categories.id"), nullable=True)
    image_url = db.Column(db.String(500))

    parent = db.relationship("Category", remote_side="Category.id", backref="subcategories")

    def __repr__(self):
        return f"<Category {self.name}>"


class Product(BaseModel):
    __tablename__ = "products"

    store_id = db.Column(db.String(36), db.ForeignKey("stores.id"), nullable=False)
    name = db.Column(db.String(300), nullable=False)
    slug = db.Column(db.String(300), nullable=False, index=True)
    description = db.Column(db.Text)
    base_price = db.Column(db.Numeric(12, 2), nullable=False)
    currency = db.Column(db.String(3), default="ARS")
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_featured = db.Column(db.Boolean, default=False)
    pet_type = db.Column(db.String(50))  # dog, cat, bird, fish, etc.
    brand = db.Column(db.String(100))
    weight = db.Column(db.Float)
    weight_unit = db.Column(db.String(10), default="kg")
    # Package size (cm) for volumetric weight; defaults apply when empty
    length_cm = db.Column(db.Float)
    width_cm = db.Column(db.Float)
    height_cm = db.Column(db.Float)

    store = db.relationship("Store", back_populates="products")
    categories = db.relationship("Category", secondary=product_categories, backref="products")
    variants = db.relationship("ProductVariant", back_populates="product", lazy="dynamic", cascade="all, delete-orphan")
    images = db.relationship("ProductImage", back_populates="product", lazy="dynamic", cascade="all, delete-orphan")

    __table_args__ = (
        db.UniqueConstraint("store_id", "slug", name="uq_product_store_slug"),
    )

    def __repr__(self):
        return f"<Product {self.name}>"


class ProductVariant(BaseModel):
    __tablename__ = "product_variants"

    product_id = db.Column(db.String(36), db.ForeignKey("products.id"), nullable=False)
    sku = db.Column(db.String(100), unique=True, nullable=False, index=True)
    name = db.Column(db.String(200), nullable=False)
    price = db.Column(db.Numeric(12, 2), nullable=False)
    attributes = db.Column(db.JSON, default=dict)  # e.g. {"size": "5kg", "flavor": "chicken"}
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    product = db.relationship("Product", back_populates="variants")
    inventory = db.relationship("Inventory", back_populates="variant", uselist=False, cascade="all, delete-orphan")

    def __repr__(self):
        return f"<ProductVariant {self.sku}>"


class ProductImage(BaseModel):
    __tablename__ = "product_images"

    product_id = db.Column(db.String(36), db.ForeignKey("products.id"), nullable=False)
    url = db.Column(db.String(500), nullable=False)
    alt_text = db.Column(db.String(200))
    sort_order = db.Column(db.Integer, default=0)
    is_primary = db.Column(db.Boolean, default=False)

    product = db.relationship("Product", back_populates="images")

    def __repr__(self):
        return f"<ProductImage {self.url}>"
