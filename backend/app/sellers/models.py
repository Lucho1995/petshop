from app.extensions import db
from app.shared.base_model import BaseModel


class Seller(BaseModel):
    __tablename__ = "sellers"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), unique=True, nullable=False)
    business_name = db.Column(db.String(200), nullable=False)
    tax_id = db.Column(db.String(50), unique=True, nullable=False)
    description = db.Column(db.Text)
    logo_url = db.Column(db.String(500))
    is_approved = db.Column(db.Boolean, default=False, nullable=False)
    rating = db.Column(db.Float, default=0.0)
    total_sales = db.Column(db.Integer, default=0)

    user = db.relationship("User", back_populates="seller_profile")
    stores = db.relationship("Store", back_populates="seller", lazy="dynamic", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Seller {self.business_name}>"
