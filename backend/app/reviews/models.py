from app.extensions import db
from app.shared.base_model import BaseModel


class Review(BaseModel):
    __tablename__ = "reviews"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    product_id = db.Column(db.String(36), db.ForeignKey("products.id"), nullable=False)
    order_id = db.Column(db.String(36), db.ForeignKey("orders.id"))
    rating = db.Column(db.Integer, nullable=False)  # 1-5
    title = db.Column(db.String(200))
    comment = db.Column(db.Text)
    is_verified_purchase = db.Column(db.Boolean, default=False)

    user = db.relationship("User", backref="reviews")
    product = db.relationship("Product", backref="reviews")

    __table_args__ = (
        db.UniqueConstraint("user_id", "product_id", name="uq_user_product_review"),
        db.CheckConstraint("rating >= 1 AND rating <= 5", name="ck_review_rating"),
    )

    def __repr__(self):
        return f"<Review user={self.user_id} product={self.product_id} rating={self.rating}>"
