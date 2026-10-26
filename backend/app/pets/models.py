from app.extensions import db
from app.shared.base_model import BaseModel


class Pet(BaseModel):
    """An animal in a customer's care. A user can have several."""

    __tablename__ = "pets"

    class Status:
        ACTIVE = "active"
        ARCHIVED = "archived"    # given up for adoption, moved away...
        DECEASED = "deceased"

    STATUSES = (Status.ACTIVE, Status.ARCHIVED, Status.DECEASED)
    # Same species as vet appointments, so a pet can be picked when booking
    SPECIES = ("dog", "cat", "bird", "fish", "rabbit", "rodent", "reptile", "other")
    SEXES = ("male", "female", "unknown")
    MAX_ACTIVE_PER_USER = 20

    owner_id = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False, index=True)
    name = db.Column(db.String(60), nullable=False)
    species = db.Column(db.String(20), nullable=False)
    breed = db.Column(db.String(100))
    sex = db.Column(db.String(10), default="unknown", nullable=False)
    birth_date = db.Column(db.Date)
    birth_date_estimated = db.Column(db.Boolean, default=False, nullable=False)
    weight_kg = db.Column(db.Numeric(5, 2))
    color = db.Column(db.String(60))
    neutered = db.Column(db.Boolean)  # None = unknown
    microchip = db.Column(db.String(30))
    # Declared by the owner for the vet. Clinical records (vaccines, visits) are
    # written only by the treating vet, never by the owner.
    allergies = db.Column(db.Text)
    conditions = db.Column(db.Text)
    notes = db.Column(db.Text)
    photo_key = db.Column(db.String(255))  # private storage key, never a public URL
    status = db.Column(db.String(20), default=Status.ACTIVE, nullable=False, index=True)

    owner = db.relationship("User")


class PetVaccination(BaseModel):
    """A vaccine or antiparasitic dose. Recorded only by the treating vet."""

    __tablename__ = "pet_vaccinations"

    KINDS = ("vaccine", "deworming_internal", "deworming_external")

    pet_id = db.Column(db.String(36), db.ForeignKey("pets.id", ondelete="CASCADE"), nullable=False, index=True)
    kind = db.Column(db.String(30), default="vaccine", nullable=False)
    name = db.Column(db.String(100), nullable=False)
    applied_on = db.Column(db.Date, nullable=False)
    next_due_on = db.Column(db.Date, index=True)  # drives "por vencer" reminders
    batch = db.Column(db.String(50))
    notes = db.Column(db.Text)
    veterinarian_id = db.Column(db.String(36), db.ForeignKey("veterinarians.id"), nullable=False, index=True)
    appointment_id = db.Column(db.String(36), db.ForeignKey("appointments.id", ondelete="SET NULL"))
    recorded_by = db.Column(db.String(36), db.ForeignKey("users.id"), nullable=False)

    pet = db.relationship("Pet")
    vet = db.relationship("Veterinarian")
