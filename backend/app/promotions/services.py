from datetime import datetime, timezone

from app.extensions import db
from app.promotions.models import Promotion, Coupon
from app.shared.errors import NotFoundError, AppError


class PromotionService:
    @staticmethod
    def create_promotion(data: dict) -> Promotion:
        promo = Promotion(**data)
        promo.save()
        return promo

    @staticmethod
    def list_active_promotions():
        now = datetime.now(timezone.utc)
        return Promotion.query.filter(
            Promotion.is_active == True,
            Promotion.start_date <= now,
            Promotion.end_date >= now,
        )

    @staticmethod
    def create_coupon(data: dict) -> Coupon:
        promo = Promotion.get_by_id(data["promotion_id"])
        if not promo:
            raise NotFoundError("Promotion not found")

        coupon = Coupon(
            code=data["code"].upper(),
            promotion_id=data["promotion_id"],
            usage_limit=data.get("usage_limit", 0),
        )
        coupon.save()
        return coupon

    @staticmethod
    def validate_coupon(code: str) -> Coupon:
        coupon = Coupon.query.filter_by(code=code.upper()).first()
        if not coupon:
            raise NotFoundError("Coupon not found")
        if not coupon.is_valid:
            raise AppError("Coupon is no longer valid")

        now = datetime.now(timezone.utc)
        promo = coupon.promotion
        if not promo.is_active or promo.start_date > now or promo.end_date < now:
            raise AppError("Promotion is not active")

        return coupon

    @staticmethod
    def use_coupon(code: str) -> None:
        coupon = Coupon.query.filter_by(code=code.upper()).first()
        if coupon:
            coupon.times_used += 1
            db.session.commit()
