import bcrypt
from flask_jwt_extended import create_access_token, create_refresh_token

from app.extensions import db
from app.auth.models import User, Role
from app.events.dispatcher import emit
from app.events.events import UserRegisteredEvent
from app.shared.errors import ConflictError, UnauthorizedError, NotFoundError

_DUMMY_HASH = bcrypt.hashpw(b"timing-equalizer", bcrypt.gensalt())


class AuthService:
    @staticmethod
    def register(data: dict) -> dict:
        if User.query.filter_by(email=data["email"]).first():
            raise ConflictError("Email already registered")

        role = Role.query.filter_by(name="customer").first()
        if not role:
            role = Role(name="customer", description="Default customer role")
            db.session.add(role)
            db.session.flush()

        user = User(
            email=data["email"],
            first_name=data["first_name"],
            last_name=data["last_name"],
            phone=data.get("phone"),
            role_id=role.id,
        )
        user.set_password(data["password"])
        user.save()

        emit(UserRegisteredEvent(
            user_id=user.id,
            email=user.email,
            first_name=user.first_name,
        ))

        tokens = AuthService._generate_tokens(user)
        return {
            "access_token": tokens["access_token"],
            "refresh_token": tokens["refresh_token"],
            "user": AuthService._user_to_dict(user),
        }

    @staticmethod
    def login(data: dict) -> dict:
        user = User.query.filter_by(email=data["email"]).first()
        if not user:
            # Spend the same bcrypt time as a real check so response timing
            # doesn't reveal which emails are registered.
            bcrypt.checkpw(data["password"].encode("utf-8"), _DUMMY_HASH)
            raise UnauthorizedError("Invalid email or password")
        if not user.check_password(data["password"]):
            raise UnauthorizedError("Invalid email or password")

        if not user.is_active:
            raise UnauthorizedError("Account is deactivated")

        tokens = AuthService._generate_tokens(user)
        return {
            "access_token": tokens["access_token"],
            "refresh_token": tokens["refresh_token"],
            "user": AuthService._user_to_dict(user),
        }

    @staticmethod
    def refresh(user_id: str) -> dict:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")
        if not user.is_active:
            raise UnauthorizedError("Account is deactivated")

        access_token = create_access_token(
            identity=user.id,
            additional_claims={"role": user.role.name},
        )
        return {"access_token": access_token}

    @staticmethod
    def change_password(user_id: str, data: dict) -> None:
        user = User.get_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        if not user.check_password(data["current_password"]):
            raise UnauthorizedError("Current password is incorrect")

        user.set_password(data["new_password"])
        user.save()

    @staticmethod
    def _generate_tokens(user: User) -> dict:
        claims = {"role": user.role.name}
        return {
            "access_token": create_access_token(identity=user.id, additional_claims=claims),
            "refresh_token": create_refresh_token(identity=user.id, additional_claims=claims),
        }

    @staticmethod
    def _user_to_dict(user: User) -> dict:
        return {
            "id": user.id,
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "phone": user.phone,
            "role": user.role.name,
            "is_active": user.is_active,
            "is_verified": user.is_verified,
        }
