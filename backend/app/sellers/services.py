from app.extensions import db
from app.auth.models import User, Role
from app.sellers.models import Seller
from app.shared.errors import NotFoundError, ConflictError, ForbiddenError


class SellerService:
    @staticmethod
    def apply(user_id: str, data: dict) -> Seller:
        if Seller.query.filter_by(user_id=user_id).first():
            raise ConflictError("User already has a seller profile")

        if Seller.query.filter_by(tax_id=data["tax_id"]).first():
            raise ConflictError("Tax ID already registered")

        seller = Seller(
            user_id=user_id,
            business_name=data["business_name"],
            tax_id=data["tax_id"],
            description=data.get("description"),
        )
        seller.save()
        return seller

    @staticmethod
    def approve(seller_id: str) -> Seller:
        seller = Seller.get_by_id(seller_id)
        if not seller:
            raise NotFoundError("Seller not found")

        seller.is_approved = True
        seller_role = Role.query.filter_by(name="seller").first()
        if not seller_role:
            seller_role = Role(name="seller", description="Seller role")
            db.session.add(seller_role)
            db.session.flush()

        seller.user.role_id = seller_role.id
        seller.save()
        return seller

    @staticmethod
    def get_seller(seller_id: str) -> Seller:
        seller = Seller.get_by_id(seller_id)
        if not seller:
            raise NotFoundError("Seller not found")
        return seller

    @staticmethod
    def get_seller_by_user(user_id: str) -> Seller:
        seller = Seller.query.filter_by(user_id=user_id).first()
        if not seller:
            raise NotFoundError("Seller profile not found")
        return seller

    @staticmethod
    def list_sellers(approved_only: bool = True):
        query = Seller.query
        if approved_only:
            query = query.filter_by(is_approved=True)
        return query

    @staticmethod
    def update_seller(user_id: str, data: dict) -> Seller:
        seller = Seller.query.filter_by(user_id=user_id).first()
        if not seller:
            raise NotFoundError("Seller profile not found")

        for key in ("business_name", "description"):
            if key in data:
                setattr(seller, key, data[key])

        seller.save()
        return seller
