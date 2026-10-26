import secrets
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.promotions.engine import Line, check, evaluate
from app.promotions.models import Coupon, Promotion, PromotionRedemption
from app.stores.models import Store
from app.shared.errors import AppError, ConflictError, ForbiddenError, NotFoundError

_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


class CouponError(AppError):
    """Coupon can't be used. `reason` lets the UI explain why."""

    def __init__(self, reason: str, **extra):
        super().__init__("Coupon cannot be applied", status_code=400, payload={"reason": reason, **extra})
        self.reason = reason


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
    # --- Cart evaluation ---

    @staticmethod
    def lines_from_cart(cart) -> list[Line]:
        lines = []
        for item in cart.items.all():
            product = item.variant.product
            lines.append(Line(
                product_id=product.id,
                store_id=product.store_id,
                pet_type=product.pet_type,
                category_ids=frozenset(c.id for c in product.categories),
                unit_price=Decimal(item.variant.price),
                quantity=item.quantity,
            ))
        return lines

    @staticmethod
    def _redemptions(promotion_id: str = None, coupon_id: str = None, user_id: str = None) -> int:
        q = db.session.query(func.count(PromotionRedemption.id))
        if promotion_id:
            q = q.filter(PromotionRedemption.promotion_id == promotion_id)
        if coupon_id:
            q = q.filter(PromotionRedemption.coupon_id == coupon_id)
        if user_id:
            q = q.filter(PromotionRedemption.user_id == user_id)
        return q.scalar()

    @staticmethod
    def _has_orders(user_id: str, exclude_order_id: str = None) -> bool:
        from app.orders.models import Order

        q = Order.query.filter(Order.user_id == user_id, Order.status != Order.Status.CANCELLED)
        if exclude_order_id:
            q = q.filter(Order.id != exclude_order_id)
        return q.first() is not None

    @staticmethod
    def promotion_blocker(promo: Promotion, user_id: str, exclude_order_id: str = None) -> str | None:
        """Why this user can't use the promotion right now (None = usable)."""
        now = _now()
        if not promo.is_active:
            return "inactive"
        if _aware(promo.start_date) > now:
            return "not_started"
        if _aware(promo.end_date) < now:
            return "expired"
        if promo.usage_limit and PromotionService._redemptions(promotion_id=promo.id) >= promo.usage_limit:
            return "exhausted"
        if promo.per_user_limit and (
            PromotionService._redemptions(promotion_id=promo.id, user_id=user_id) >= promo.per_user_limit
        ):
            return "already_used"
        if promo.first_purchase_only and PromotionService._has_orders(user_id, exclude_order_id):
            return "first_purchase_only"
        return None

    @staticmethod
    def coupon_blocker(coupon: Coupon, user_id: str, exclude_order_id: str = None) -> str | None:
        if not coupon.is_active:
            return "inactive"
        if coupon.user_id and coupon.user_id != user_id:
            return "not_found"  # personal coupons of others don't exist for you
        if coupon.expires_at and _aware(coupon.expires_at) < _now():
            return "expired"
        if coupon.usage_limit and coupon.times_used >= coupon.usage_limit:
            return "exhausted"
        if coupon.per_user_limit and (
            PromotionService._redemptions(coupon_id=coupon.id, user_id=user_id) >= coupon.per_user_limit
        ):
            return "already_used"
        return PromotionService.promotion_blocker(coupon.promotion, user_id, exclude_order_id)

    @staticmethod
    def find_coupon(code: str) -> Coupon | None:
        if not code:
            return None
        return Coupon.query.filter(func.upper(Coupon.code) == code.strip().upper()).first()

    @staticmethod
    def candidates(user_id: str, coupon_code: str | None) -> tuple[list, Coupon | None]:
        """Automatic promotions usable by the user, plus the coupon's promotion.

        Raises CouponError when a coupon code is given but can't be used."""
        now = _now()
        autos = Promotion.query.filter(
            Promotion.is_active.is_(True),
            Promotion.requires_coupon.is_(False),
            Promotion.start_date <= now,
            Promotion.end_date >= now,
        ).all()
        result = [(p, None) for p in autos if PromotionService.promotion_blocker(p, user_id) is None]

        coupon = None
        if coupon_code:
            coupon = PromotionService.find_coupon(coupon_code)
            if not coupon:
                raise CouponError("not_found")
            reason = PromotionService.coupon_blocker(coupon, user_id)
            if reason:
                raise CouponError(reason)
            result.append((coupon.promotion, coupon.code))
        return result, coupon

    @staticmethod
    def evaluate_cart(user_id: str, lines: list[Line], shipping_cost: Decimal, coupon_code: str | None):
        """Evaluate a cart. Returns (Evaluation, coupon_error_reason or None)."""
        coupon_error = None
        try:
            candidates, coupon = PromotionService.candidates(user_id, coupon_code)
        except CouponError as err:
            coupon_error = err.reason
            candidates, coupon = PromotionService.candidates(user_id, None)

        if coupon and not coupon_error:
            amount, _, reason = check(coupon.promotion, lines, shipping_cost)
            if amount <= 0:
                coupon_error = reason or "not_applicable"
        return evaluate(candidates, lines, shipping_cost), coupon_error

    @staticmethod
    def record_redemptions(order, user_id: str, evaluation) -> None:
        """Persist uses inside the order transaction, re-checking limits under row locks
        so concurrent checkouts can't exceed them."""
        promo_ids = [r.promotion.id for r in evaluation.applied]
        if not promo_ids:
            return
        Promotion.query.filter(Promotion.id.in_(promo_ids)).with_for_update().all()

        for r in evaluation.applied:
            promo = r.promotion
            # The order being created must not count as a previous purchase
            reason = PromotionService.promotion_blocker(promo, user_id, exclude_order_id=order.id)
            if reason:
                raise CouponError(reason, promotion=promo.name)

            coupon = None
            if r.coupon_code:
                coupon = PromotionService.find_coupon(r.coupon_code)
                reason = PromotionService.coupon_blocker(coupon, user_id, order.id) if coupon else "not_found"
                if reason:
                    raise CouponError(reason)
                # Atomic increment that respects the coupon's global limit
                updated = (
                    Coupon.query.filter(
                        Coupon.id == coupon.id,
                        (Coupon.usage_limit == 0) | (Coupon.times_used < Coupon.usage_limit),
                    )
                    .update({Coupon.times_used: Coupon.times_used + 1}, synchronize_session=False)
                )
                if not updated:
                    raise CouponError("exhausted")

            db.session.add(PromotionRedemption(
                promotion_id=promo.id,
                coupon_id=coupon.id if coupon else None,
                user_id=user_id,
                order_id=order.id,
                amount=r.amount,
            ))

    # --- Customer wallet ---

    @staticmethod
    def summary(promo: Promotion) -> dict:
        """Public description of a promotion (what the customer may see)."""
        from app.products.models import Category, Product

        names = []
        ids = promo.target_ids or []
        if promo.applies_to == Promotion.Scope.PRODUCTS and ids:
            names = [p.name for p in Product.query.filter(Product.id.in_(ids)).all()]
        elif promo.applies_to == Promotion.Scope.CATEGORIES and ids:
            names = [c.name for c in Category.query.filter(Category.id.in_(ids)).all()]
        elif promo.applies_to == Promotion.Scope.STORES and ids:
            names = [s.name for s in Store.query.filter(Store.id.in_(ids)).all()]
        elif promo.applies_to == Promotion.Scope.PET_TYPES:
            names = list(ids)
        return {
            "id": promo.id,
            "name": promo.name,
            "description": promo.description,
            "kind": promo.discount_type,
            "discount_value": str(promo.discount_value or 0),
            "buy_quantity": promo.buy_quantity,
            "pay_quantity": promo.pay_quantity,
            "tiers": promo.tiers or [],
            "same_product_only": promo.same_product_only,
            "applies_to": promo.applies_to,
            "target_names": names,
            "min_purchase": str(promo.min_purchase or 0),
            "min_quantity": promo.min_quantity or 0,
            "max_discount": str(promo.max_discount) if promo.max_discount else None,
            "first_purchase_only": promo.first_purchase_only,
            "start_date": _aware(promo.start_date).isoformat(),
            "end_date": _aware(promo.end_date).isoformat(),
        }

    @staticmethod
    def wallet(user_id: str) -> dict:
        coupons = (
            Coupon.query.filter(
                (Coupon.user_id == user_id) | ((Coupon.is_public.is_(True)) & (Coupon.user_id.is_(None)))
            )
            .order_by(Coupon.created_at.desc())
            .all()
        )
        items = []
        for c in coupons:
            reason = PromotionService.coupon_blocker(c, user_id)
            if reason == "inactive" and not c.user_id:
                continue  # hide disabled public coupons
            status = {
                None: "available",
                "already_used": "used",
                "expired": "expired",
                "exhausted": "exhausted",
                "not_started": "upcoming",
                "first_purchase_only": "not_eligible",
                "inactive": "inactive",
            }.get(reason, "not_eligible")
            # Public coupons the user can no longer use only clutter the wallet if
            # they expired long ago; personal ones always stay as history.
            promo_end = _aware(c.expires_at) or _aware(c.promotion.end_date)
            used = PromotionService._redemptions(coupon_id=c.id, user_id=user_id)
            items.append({
                "code": c.code,
                "status": status,
                "personal": bool(c.user_id),
                "valid_until": min(promo_end, _aware(c.promotion.end_date)).isoformat(),
                "uses_left": (max(c.per_user_limit - used, 0) if c.per_user_limit else None),
                "promotion": PromotionService.summary(c.promotion),
            })

        now = _now()
        automatic = Promotion.query.filter(
            Promotion.is_active.is_(True),
            Promotion.requires_coupon.is_(False),
            Promotion.start_date <= now,
            Promotion.end_date >= now,
        ).order_by(Promotion.priority.desc(), Promotion.end_date.asc()).all()
        return {
            "coupons": items,
            "automatic": [
                PromotionService.summary(p) for p in automatic
                if PromotionService.promotion_blocker(p, user_id) is None
            ],
        }

    # --- Management (admin / seller) ---

    @staticmethod
    def get(promotion_id: str) -> Promotion:
        promo = Promotion.get_by_id(promotion_id)
        if not promo:
            raise NotFoundError("Promotion not found")
        return promo

    @staticmethod
    def list_admin(search: str = "", status: str = "", kind: str = ""):
        now = _now()
        q = Promotion.query
        if search:
            q = q.filter(Promotion.name.ilike(f"%{search}%"))
        if kind:
            q = q.filter(Promotion.discount_type == kind)
        if status == "active":
            q = q.filter(Promotion.is_active.is_(True), Promotion.start_date <= now, Promotion.end_date >= now)
        elif status == "scheduled":
            q = q.filter(Promotion.is_active.is_(True), Promotion.start_date > now)
        elif status == "expired":
            q = q.filter(Promotion.end_date < now)
        elif status == "inactive":
            q = q.filter(Promotion.is_active.is_(False))
        return q.order_by(Promotion.created_at.desc())

    @staticmethod
    def stats(promo: Promotion) -> dict:
        count, total = db.session.query(
            func.count(PromotionRedemption.id), func.coalesce(func.sum(PromotionRedemption.amount), 0)
        ).filter(PromotionRedemption.promotion_id == promo.id).one()
        return {"redemptions": count, "total_discount": str(money2(total)), "coupons": promo.coupons.count()}

    @staticmethod
    def create_promotion(data: dict, user_id: str, is_admin: bool = False) -> Promotion:
        _check_store_owner(data.get("store_id"), user_id, is_admin)
        promo = Promotion(**data)
        return promo.save()

    @staticmethod
    def update_promotion(promotion_id: str, data: dict) -> Promotion:
        promo = PromotionService.get(promotion_id)
        for key, value in data.items():
            setattr(promo, key, value)
        return promo.save()

    @staticmethod
    def set_active(promotion_id: str, active: bool) -> Promotion:
        promo = PromotionService.get(promotion_id)
        promo.is_active = active
        return promo.save()

    @staticmethod
    def delete_promotion(promotion_id: str) -> None:
        promo = PromotionService.get(promotion_id)
        if promo.redemptions.count():
            raise ConflictError("Promotion has been used in orders; deactivate it instead")
        promo.coupons.delete()
        promo.delete()

    @staticmethod
    def list_active_promotions():
        now = _now()
        return Promotion.query.filter(
            Promotion.is_active.is_(True),
            Promotion.start_date <= now,
            Promotion.end_date >= now,
        )

    # --- Coupons ---

    @staticmethod
    def _new_code(prefix: str = "") -> str:
        while True:
            code = (prefix.upper() + "-" if prefix else "") + "".join(secrets.choice(_CODE_ALPHABET) for _ in range(8))
            if not PromotionService.find_coupon(code):
                return code

    @staticmethod
    def create_coupons(promotion_id: str, data: dict, user_id: str = None, is_admin: bool = True) -> list[Coupon]:
        from app.auth.models import User

        promo = PromotionService.get(promotion_id)
        _check_store_owner(promo.store_id, user_id, is_admin)

        owner_id = None
        if data.get("user_email"):
            owner = User.query.filter(func.lower(User.email) == data["user_email"].strip().lower()).first()
            if not owner:
                raise NotFoundError("User not found")
            owner_id = owner.id

        quantity = data.get("quantity", 1)
        if data.get("code") and quantity > 1:
            raise AppError("A fixed code can only create one coupon")
        if data.get("code") and PromotionService.find_coupon(data["code"]):
            raise ConflictError("Coupon code already exists")

        coupons = []
        for _ in range(quantity):
            coupons.append(Coupon(
                code=(data.get("code") or PromotionService._new_code(data.get("prefix", ""))).strip().upper(),
                promotion_id=promo.id,
                usage_limit=data.get("usage_limit", 0),
                per_user_limit=data.get("per_user_limit", 1),
                is_public=data.get("is_public", False) and not owner_id,
                user_id=owner_id,
                expires_at=data.get("expires_at"),
                is_active=True,
            ))
        promo.requires_coupon = True
        db.session.add_all(coupons)
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            raise ConflictError("Coupon code already exists")
        return coupons

    @staticmethod
    def create_coupon(data: dict, user_id: str, is_admin: bool = False) -> Coupon:
        """Legacy single-coupon creation (seller endpoint)."""
        return PromotionService.create_coupons(
            data["promotion_id"],
            {"code": data["code"], "usage_limit": data.get("usage_limit", 0)},
            user_id,
            is_admin,
        )[0]

    @staticmethod
    def update_coupon(coupon_id: str, data: dict) -> Coupon:
        coupon = Coupon.get_by_id(coupon_id)
        if not coupon:
            raise NotFoundError("Coupon not found")
        for key in ("is_active", "usage_limit", "per_user_limit", "is_public", "expires_at"):
            if key in data:
                setattr(coupon, key, data[key])
        return coupon.save()

    @staticmethod
    def delete_coupon(coupon_id: str) -> None:
        coupon = Coupon.get_by_id(coupon_id)
        if not coupon:
            raise NotFoundError("Coupon not found")
        if coupon.times_used or PromotionService._redemptions(coupon_id=coupon.id):
            raise ConflictError("Coupon has been used; deactivate it instead")
        coupon.delete()

    @staticmethod
    def validate_coupon(code: str, user_id: str) -> Coupon:
        coupon = PromotionService.find_coupon(code)
        if not coupon:
            raise CouponError("not_found")
        reason = PromotionService.coupon_blocker(coupon, user_id)
        if reason:
            raise CouponError(reason)
        return coupon


def money2(value) -> Decimal:
    return Decimal(value or 0).quantize(Decimal("0.01"))
