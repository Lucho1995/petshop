from app.extensions import db
from app.auth.models import User, Address
from app.shared.errors import NotFoundError


class UserService:
    @staticmethod
    def get_profile(user_id: str) -> User:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        return user

    @staticmethod
    def update_profile(user_id: str, data: dict) -> User:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        for key in ("first_name", "last_name", "phone"):
            if key in data:
                setattr(user, key, data[key])

        user.save()
        return user

    @staticmethod
    def list_addresses(user_id: str):
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        return user.addresses.all()

    @staticmethod
    def add_address(user_id: str, data: dict) -> Address:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        if data.get("is_default"):
            Address.query.filter_by(user_id=user_id, is_default=True).update(
                {"is_default": False}
            )

        address = Address(user_id=user_id, **data)
        address.save()
        return address

    @staticmethod
    def update_address(user_id: str, address_id: str, data: dict) -> Address:
        address = Address.query.filter_by(id=address_id, user_id=user_id).first()
        if not address:
            raise NotFoundError("Address not found")

        if data.get("is_default"):
            Address.query.filter_by(user_id=user_id, is_default=True).update(
                {"is_default": False}
            )

        for key, value in data.items():
            setattr(address, key, value)

        address.save()
        return address

    @staticmethod
    def delete_address(user_id: str, address_id: str) -> None:
        address = Address.query.filter_by(id=address_id, user_id=user_id).first()
        if not address:
            raise NotFoundError("Address not found")
        address.delete()
