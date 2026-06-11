from app.extensions import db
from app.shared.base_model import BaseModel


class Country(BaseModel):
    __tablename__ = "countries"

    name = db.Column(db.String(100), nullable=False, unique=True)
    code = db.Column(db.String(3), nullable=False, unique=True)
    phone_code = db.Column(db.String(10), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    provinces = db.relationship(
        "Province",
        back_populates="country",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )

    def __repr__(self):
        return f"<Country {self.name}>"


class Province(BaseModel):
    __tablename__ = "provinces"

    country_id = db.Column(db.String(36), db.ForeignKey("countries.id"), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    code = db.Column(db.String(10), nullable=True)
    is_active = db.Column(db.Boolean, default=True, nullable=False)

    country = db.relationship("Country", back_populates="provinces")

    def __repr__(self):
        return f"<Province {self.name}>"
