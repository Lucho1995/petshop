from app.extensions import db
from app.shared.base_model import BaseModel


class Veterinarian(BaseModel):
    """A professional that patients can book appointments with."""

    __tablename__ = "veterinarians"

    first_name = db.Column(db.String(100), nullable=False)
    last_name = db.Column(db.String(100), nullable=False)
    license_number = db.Column(db.String(50), unique=True, nullable=False)  # matrícula
    specialty = db.Column(db.String(100))
    bio = db.Column(db.Text)
    photo_url = db.Column(db.String(500))
    slot_minutes = db.Column(db.Integer, default=60, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    # Login for the vet panel (role "vet"). Optional: not every professional logs in.
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), unique=True, index=True)

    user = db.relationship("User")
    schedules = db.relationship(
        "VetSchedule",
        back_populates="vet",
        cascade="all, delete-orphan",
        order_by=lambda: [VetSchedule.weekday, VetSchedule.start_time],
    )
    time_off = db.relationship(
        "VetTimeOff", back_populates="vet", lazy="dynamic", cascade="all, delete-orphan"
    )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    def __repr__(self):
        return f"<Veterinarian {self.full_name}>"


class VetSchedule(BaseModel):
    """A weekly working block, e.g. Mondays 09:00-13:00 (clinic local time)."""

    __tablename__ = "vet_schedules"
    __table_args__ = (
        db.CheckConstraint("weekday BETWEEN 0 AND 6", name="ck_vet_schedule_weekday"),
        db.CheckConstraint("end_time > start_time", name="ck_vet_schedule_range"),
    )

    vet_id = db.Column(db.String(36), db.ForeignKey("veterinarians.id"), nullable=False, index=True)
    weekday = db.Column(db.Integer, nullable=False)  # 0 = Monday ... 6 = Sunday
    start_time = db.Column(db.Time, nullable=False)
    end_time = db.Column(db.Time, nullable=False)

    vet = db.relationship("Veterinarian", back_populates="schedules")


class VetTimeOff(BaseModel):
    """A period the vet doesn't attend (vacation, holiday, training...)."""

    __tablename__ = "vet_time_off"
    __table_args__ = (
        db.CheckConstraint("end_at > start_at", name="ck_vet_time_off_range"),
    )

    vet_id = db.Column(db.String(36), db.ForeignKey("veterinarians.id"), nullable=False, index=True)
    start_at = db.Column(db.DateTime(timezone=True), nullable=False)
    end_at = db.Column(db.DateTime(timezone=True), nullable=False)
    reason = db.Column(db.String(200))

    vet = db.relationship("Veterinarian", back_populates="time_off")


class Appointment(BaseModel):
    __tablename__ = "appointments"

    class Status:
        CONFIRMED = "confirmed"
        CANCELLED = "cancelled"
        COMPLETED = "completed"
        NO_SHOW = "no_show"

    PET_TYPES = ("dog", "cat", "bird", "fish", "rabbit", "rodent", "reptile", "other")

    __table_args__ = (
        # Last line of defence against double booking: a vet can't have two
        # non-cancelled appointments starting at the same time, even if two
        # requests race past the service-level checks.
        db.Index(
            "uq_appointments_vet_slot_active",
            "vet_id",
            "start_at",
            unique=True,
            postgresql_where=db.text("status <> 'cancelled'"),
            sqlite_where=db.text("status <> 'cancelled'"),
        ),
        db.CheckConstraint("end_at > start_at", name="ck_appointment_range"),
    )

    code = db.Column(db.String(12), unique=True, nullable=False)  # booking reference
    vet_id = db.Column(db.String(36), db.ForeignKey("veterinarians.id"), nullable=False, index=True)
    user_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    start_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)
    end_at = db.Column(db.DateTime(timezone=True), nullable=False)
    status = db.Column(db.String(20), default=Status.CONFIRMED, nullable=False)

    owner_name = db.Column(db.String(200), nullable=False)
    owner_phone = db.Column(db.String(30), nullable=False)
    owner_email = db.Column(db.String(255), nullable=False)
    # Optional link to the pet's profile. The pet_* columns below stay as a
    # snapshot, so history doesn't change if the profile is edited later.
    pet_id = db.Column(db.String(36), db.ForeignKey("pets.id", ondelete="SET NULL"), index=True)
    pet_name = db.Column(db.String(100), nullable=False)
    pet_type = db.Column(db.String(20), nullable=False)
    pet_breed = db.Column(db.String(100))
    pet_age_years = db.Column(db.Integer)
    reason = db.Column(db.Text)

    cancelled_at = db.Column(db.DateTime(timezone=True))
    cancelled_by = db.Column(db.String(20))  # "client" | "clinic"
    cancel_reason = db.Column(db.String(300))
    reminder_sent_at = db.Column(db.DateTime(timezone=True))
    admin_notes = db.Column(db.Text)  # internal, never shown to the client

    vet = db.relationship("Veterinarian")
    user = db.relationship("User")
    pet = db.relationship("Pet")

    def __repr__(self):
        return f"<Appointment {self.code} {self.status}>"
