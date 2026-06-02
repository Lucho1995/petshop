from app.extensions import db
from app.reviews.models import Review
from app.orders.models import Order
from app.shared.errors import NotFoundError, ConflictError


class ReviewService:
    @staticmethod
    def create_review(user_id: str, data: dict) -> Review:
        existing = Review.query.filter_by(
            user_id=user_id, product_id=data["product_id"]
        ).first()
        if existing:
            raise ConflictError("You already reviewed this product")

        is_verified = False
        if data.get("order_id"):
            order = Order.query.filter_by(
                id=data["order_id"], user_id=user_id, status="delivered"
            ).first()
            if order:
                is_verified = True

        review = Review(
            user_id=user_id,
            product_id=data["product_id"],
            order_id=data.get("order_id"),
            rating=data["rating"],
            title=data.get("title"),
            comment=data.get("comment"),
            is_verified_purchase=is_verified,
        )
        review.save()
        return review

    @staticmethod
    def list_product_reviews(product_id: str):
        return Review.query.filter_by(product_id=product_id).order_by(Review.created_at.desc())

    @staticmethod
    def get_product_rating(product_id: str) -> dict:
        reviews = Review.query.filter_by(product_id=product_id).all()
        if not reviews:
            return {"average": 0, "count": 0}
        avg = sum(r.rating for r in reviews) / len(reviews)
        return {"average": round(avg, 1), "count": len(reviews)}
