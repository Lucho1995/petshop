import uuid

from app.appointments.models import Appointment
from app.extensions import db
from app.pets.models import Pet
from app.shared.errors import AppError, ConflictError, NotFoundError
from app.shared.images import sanitize_photo
from app.shared.private_storage import PrivateStorage
from app.appointments.services import now_utc

_TEXT_FIELDS = ("name", "breed", "color", "microchip", "allergies", "conditions", "notes")


def _clean(data: dict) -> dict:
    """Trim text and turn blank optional strings into NULL."""
    out = dict(data)
    for key in _TEXT_FIELDS:
        if key in out and isinstance(out[key], str):
            out[key] = out[key].strip() or None
    return out


class PetService:
    @staticmethod
    def list_for_owner(owner_id: str, status: str | None = None) -> list[Pet]:
        query = Pet.query.filter_by(owner_id=owner_id)
        if status:
            query = query.filter_by(status=status)
        # Active first, then alphabetically
        return sorted(query.all(), key=lambda p: (p.status != Pet.Status.ACTIVE, p.name.lower()))

    @staticmethod
    def get_for_owner(pet_id: str, owner_id: str) -> Pet:
        pet = Pet.query.filter_by(id=pet_id, owner_id=owner_id).first()
        if not pet:
            raise NotFoundError("Pet not found")
        return pet

    @staticmethod
    def get(pet_id: str) -> Pet:
        pet = db.session.get(Pet, pet_id)
        if not pet:
            raise NotFoundError("Pet not found")
        return pet

    @staticmethod
    def _check_active_limit(owner_id: str) -> None:
        active = Pet.query.filter_by(owner_id=owner_id, status=Pet.Status.ACTIVE).count()
        if active >= Pet.MAX_ACTIVE_PER_USER:
            raise AppError(f"You can have at most {Pet.MAX_ACTIVE_PER_USER} active pets")

    @staticmethod
    def create(owner_id: str, data: dict) -> Pet:
        PetService._check_active_limit(owner_id)
        data = _clean(data)
        data.pop("status", None)
        if not data.get("name"):
            raise AppError("Name is required")
        pet = Pet(owner_id=owner_id, **data)
        db.session.add(pet)
        db.session.commit()
        return pet

    @staticmethod
    def update(pet_id: str, owner_id: str, data: dict) -> Pet:
        pet = PetService.get_for_owner(pet_id, owner_id)
        data = _clean(data)
        if "name" in data and not data["name"]:
            raise AppError("Name is required")
        if data.get("status") == Pet.Status.ACTIVE and pet.status != Pet.Status.ACTIVE:
            PetService._check_active_limit(owner_id)
        for key, value in data.items():
            setattr(pet, key, value)
        db.session.commit()
        return pet

    @staticmethod
    def delete(pet_id: str, owner_id: str) -> None:
        pet = PetService.get_for_owner(pet_id, owner_id)
        # A pet seen at the clinic keeps its history: archive it instead
        if Appointment.query.filter_by(pet_id=pet.id).first():
            raise ConflictError("This pet has appointment history: archive it instead of deleting it")
        key = pet.photo_key
        db.session.delete(pet)
        db.session.commit()
        if key:
            PrivateStorage.delete(key)

    # --- Photo ---

    @staticmethod
    def set_photo(pet_id: str, owner_id: str, data: bytes) -> Pet:
        pet = PetService.get_for_owner(pet_id, owner_id)
        clean = sanitize_photo(data)
        key = f"pets/{pet.id}/{uuid.uuid4().hex}.webp"
        PrivateStorage.put(key, clean, "image/webp")
        old, pet.photo_key = pet.photo_key, key
        db.session.commit()
        if old:
            PrivateStorage.delete(old)
        return pet

    @staticmethod
    def remove_photo(pet_id: str, owner_id: str) -> Pet:
        pet = PetService.get_for_owner(pet_id, owner_id)
        old, pet.photo_key = pet.photo_key, None
        db.session.commit()
        if old:
            PrivateStorage.delete(old)
        return pet

    @staticmethod
    def photo_bytes(pet: Pet) -> bytes:
        data = PrivateStorage.get(pet.photo_key) if pet.photo_key else None
        if data is None:
            raise NotFoundError("Photo not found")
        return data

    # --- Appointments ---

    @staticmethod
    def appointments(pet: Pet):
        return Appointment.query.filter_by(pet_id=pet.id).order_by(Appointment.start_at.desc())

    @staticmethod
    def next_appointment(pet: Pet) -> Appointment | None:
        return (
            Appointment.query.filter(
                Appointment.pet_id == pet.id,
                Appointment.status == Appointment.Status.CONFIRMED,
                Appointment.start_at > now_utc(),
            )
            .order_by(Appointment.start_at.asc())
            .first()
        )
