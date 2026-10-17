from datetime import datetime, timezone

from app.extensions import db
from app.promotions.models import Promotion, Coupon
from app.stores.models import Store
from app.shared.errors import NotFoundError, AppError, ForbiddenError


def _check_store_owner(store_id, user_id: str, is_admin: bool) -> None:
    """Sellers may only manage promotions of their own stores; store-less
    (marketplace-wide) promotions are admin only."""
    if is_admin:
        return
    if not store_id:
        raise ForbiddenError("Only admins can create marketplace-wide promotions")
    store = Store.get_by_id(store_id)
    if not store:
        raise NotFoundError("Store not found")
    if store.seller.user_id != user_id:
        raise ForbiddenError("Not your store")


class PromotionService:
    @staticmethod
    def create_promotion(data: dict, user_id: str, is_admin: bool = False) -> Promotion:
        _check_store_owner(data.get("store_id"), user_id, is_admin)
        if data["discount_type"] == "percentage" and data["discount_value"] > 100:
            raise AppError("Percentage discount cannot exceed 100")
        if data["end_date"] <= data["start_date"]:
            raise AppError("end_date must be after start_date")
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
    def create_coupon(data: dict, user_id: str, is_admin: bool = False) -> Coupon:
        promo = Promotion.get_by_id(data["promotion_id"])
        if not promo:
            raise NotFoundError("Promotion not found")
        _check_store_owner(promo.store_id, user_id, is_admin)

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
