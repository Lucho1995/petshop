"""Vet panel: a professional's agenda, patients and clinical records.

Access rule: a vet only sees pets that have (or had) an appointment with them.
The link user -> Veterinarian is checked on every request, so removing a vet's
access takes effect immediately, even with a still-valid token.
"""
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from flask import current_app

from app.appointments.models import Appointment, Veterinarian
from app.appointments.services import AppointmentService, now_utc
from app.extensions import db
from app.pets.models import Pet, PetVaccination
from app.shared.errors import AppError, ForbiddenError, NotFoundError


class VetService:
    @staticmethod
    def current(user_id: str) -> Veterinarian:
        vet = Veterinarian.query.filter_by(user_id=user_id, is_active=True).first()
        if not vet:
            raise ForbiddenError("No active veterinarian profile for this user")
        return vet

    # --- Agenda ---

    @staticmethod
    def agenda(vet: Veterinarian, scope: str):
        query = Appointment.query.filter_by(vet_id=vet.id)
        now = now_utc()
        if scope == "past":
            return query.filter(Appointment.start_at < now).order_by(Appointment.start_at.desc())
        # "Upcoming" includes everything from the clinic's midnight today, so the
        # morning's appointments stay on the agenda to be closed
        tz = ZoneInfo(current_app.config["CLINIC_TIMEZONE"])
        start_of_today = datetime.now(tz).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
        query = query.filter(Appointment.start_at >= start_of_today, Appointment.status != Appointment.Status.CANCELLED)
        return query.order_by(Appointment.start_at.asc())

    @staticmethod
    def get_appointment(vet: Veterinarian, appointment_id: str) -> Appointment:
        appt = Appointment.query.filter_by(id=appointment_id, vet_id=vet.id).first()
        if not appt:
            raise NotFoundError("Appointment not found")
        return appt

    @staticmethod
    def close_appointment(vet: Veterinarian, appointment_id: str, data: dict) -> Appointment:
        VetService.get_appointment(vet, appointment_id)
        return AppointmentService.update_by_clinic(appointment_id, data)

    # --- Patients ---

    @staticmethod
    def has_access(vet: Veterinarian, pet_id: str) -> bool:
        return db.session.query(
            Appointment.query.filter_by(vet_id=vet.id, pet_id=pet_id).exists()
        ).scalar()

    @staticmethod
    def get_patient(vet: Veterinarian, pet_id: str) -> Pet:
        pet = db.session.get(Pet, pet_id)
        # Same answer for "doesn't exist" and "not your patient": no enumeration
        if not pet or not VetService.has_access(vet, pet_id):
            raise NotFoundError("Patient not found")
        return pet

    @staticmethod
    def patients(vet: Veterinarian) -> list[Pet]:
        ids = db.session.query(Appointment.pet_id).filter(
            Appointment.vet_id == vet.id, Appointment.pet_id.isnot(None)
        ).distinct()
        return Pet.query.filter(Pet.id.in_(ids)).order_by(Pet.name).all()

    @staticmethod
    def patient_appointments(vet: Veterinarian, pet: Pet):
        return Appointment.query.filter_by(vet_id=vet.id, pet_id=pet.id).order_by(Appointment.start_at.desc())

    @staticmethod
    def create_profile_from_appointment(vet: Veterinarian, appointment_id: str) -> Pet:
        """Turn the pet data typed at booking into a profile owned by the client."""
        appt = VetService.get_appointment(vet, appointment_id)
        if appt.pet_id:
            raise AppError("This appointment already has a pet profile")
        birth = None
        if appt.pet_age_years is not None:
            today = date.today()
            birth = today.replace(year=today.year - appt.pet_age_years) if not (today.month == 2 and today.day == 29) \
                else date(today.year - appt.pet_age_years, 2, 28)
        pet = Pet(
            owner_id=appt.user_id, name=appt.pet_name, species=appt.pet_type, breed=appt.pet_breed,
            birth_date=birth, birth_date_estimated=birth is not None,
        )
        db.session.add(pet)
        db.session.flush()
        appt.pet_id = pet.id
        db.session.commit()
        return pet

    # --- Vaccinations ---

    @staticmethod
    def vaccinations(pet: Pet):
        return PetVaccination.query.filter_by(pet_id=pet.id).order_by(
            PetVaccination.applied_on.desc(), PetVaccination.created_at.desc()
        )

    @staticmethod
    def add_vaccination(vet: Veterinarian, user_id: str, pet_id: str, data: dict) -> PetVaccination:
        pet = VetService.get_patient(vet, pet_id)
        appointment_id = data.pop("appointment_id", None)
        if appointment_id:
            appt = VetService.get_appointment(vet, appointment_id)
            if appt.pet_id != pet.id:
                raise AppError("The appointment belongs to another pet")
        v = PetVaccination(
            pet_id=pet.id, veterinarian_id=vet.id, recorded_by=user_id, appointment_id=appointment_id,
            **_clean(data),
        )
        db.session.add(v)
        db.session.commit()
        return v

    @staticmethod
    def _own_record(vet: Veterinarian, vaccination_id: str) -> PetVaccination:
        v = db.session.get(PetVaccination, vaccination_id)
        if not v or not VetService.has_access(vet, v.pet_id):
            raise NotFoundError("Record not found")
        # Records are signed: only whoever applied it can correct it
        if v.veterinarian_id != vet.id:
            raise ForbiddenError("Only the vet who recorded it can change it")
        return v

    @staticmethod
    def update_vaccination(vet: Veterinarian, vaccination_id: str, data: dict) -> PetVaccination:
        v = VetService._own_record(vet, vaccination_id)
        data.pop("appointment_id", None)
        for key, value in _clean(data).items():
            setattr(v, key, value)
        if v.next_due_on and v.next_due_on <= v.applied_on:
            raise AppError("The next dose must be after the application date")
        db.session.commit()
        return v

    @staticmethod
    def delete_vaccination(vet: Veterinarian, vaccination_id: str) -> None:
        v = VetService._own_record(vet, vaccination_id)
        db.session.delete(v)
        db.session.commit()


def _clean(data: dict) -> dict:
    out = dict(data)
    for key in ("name", "batch", "notes"):
        if isinstance(out.get(key), str):
            out[key] = out[key].strip() or None
    return out
