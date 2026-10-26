from app.extensions import db
from app.shared.base_model import BaseModel


class Store(BaseModel):
    __tablename__ = "stores"

    seller_id = db.Column(db.String(36), db.ForeignKey("sellers.id"), nullable=False)
    name = db.Column(db.String(200), nullable=False)
    slug = db.Column(db.String(200), unique=True, nullable=False, index=True)
    description = db.Column(db.Text)
    logo_url = db.Column(db.String(500))
    banner_url = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    has_physical_store = db.Column(db.Boolean, default=False, nullable=False)
    address = db.Column(db.String(500))
    # Shipping origin (carriers quote from here)
    postal_code = db.Column(db.String(10))
    province = db.Column(db.String(100))
    city = db.Column(db.String(100))
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)

    seller = db.relationship("Seller", back_populates="stores")
    products = db.relationship("Product", back_populates="store", lazy="dynamic", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Store {self.name}>"
