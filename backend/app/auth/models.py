import bcrypt

from app.extensions import db
from app.shared.base_model import BaseModel


class Role(BaseModel):
    __tablename__ = "roles"

    name = db.Column(db.String(50), unique=True, nullable=False)
    description = db.Column(db.String(200))

    users = db.relationship("User", back_populates="role", lazy="dynamic")

    def __repr__(self):
        return f"<Role {self.name}>"


class User(BaseModel):
    __tablename__ = "users"

    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    first_name = db.Column(db.String(100), nullable=False)
    last_name = db.Column(db.String(100), nullable=False)
    phone = db.Column(db.String(30))
    avatar_url = db.Column(db.String(500))
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    is_verified = db.Column(db.Boolean, default=False, nullable=False)

    role_id = db.Column(db.String(36), db.ForeignKey("roles.id"), nullable=False)
    role = db.relationship("Role", back_populates="users")

    addresses = db.relationship("Address", back_populates="user", lazy="dynamic", cascade="all, delete-orphan")
    seller_profile = db.relationship("Seller", back_populates="user", uselist=False, cascade="all, delete-orphan")

    def set_password(self, password: str) -> None:
        self.password_hash = bcrypt.hashpw(
            password.encode("utf-8"), bcrypt.gensalt()
        ).decode("utf-8")

    def check_password(self, password: str) -> bool:
        return bcrypt.checkpw(
            password.encode("utf-8"), self.password_hash.encode("utf-8")
        )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    def __repr__(self):
        return f"<User {self.email}>"


class Address(BaseModel):
    __tablename__ = "addresses"

    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)
    label = db.Column(db.String(50), default="home")
    street = db.Column(db.String(255), nullable=False)
    number = db.Column(db.String(20), nullable=False)
    floor = db.Column(db.String(10))
    apartment = db.Column(db.String(10))
    city = db.Column(db.String(100), nullable=False)
    state = db.Column(db.String(100), nullable=False)
    zip_code = db.Column(db.String(20), nullable=False)
    country = db.Column(db.String(100), default="Argentina")
    is_default = db.Column(db.Boolean, default=False)

    user = db.relationship("User", back_populates="addresses")

    def __repr__(self):
        return f"<Address {self.street} {self.number}, {self.city}>"
