"""Vet appointment booking.

Schedules are weekly blocks in the clinic's local time; bookable slots are
derived from them on the fly (minus time off, existing appointments and the
minimum lead time). All datetimes are stored and compared in UTC.

Double booking is prevented in three layers:
  1. the requested start must be one of the slots currently offered,
  2. the vet row is locked (SELECT ... FOR UPDATE) so bookings for the same
     vet are serialised,
  3. a partial unique index on (vet_id, start_at) for non-cancelled rows.
"""
import secrets
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from flask import current_app
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.appointments.models import Appointment, Veterinarian, VetSchedule, VetTimeOff
from app.events.dispatcher import emit
from app.events.events import (
    AppointmentBookedEvent,
    AppointmentCancelledEvent,
    AppointmentRescheduledEvent,
)
from app.shared.errors import AppError, ConflictError, NotFoundError

MAX_RANGE_DAYS = 31
_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I lookalikes


# --- Time helpers ---

def clinic_tz() -> ZoneInfo:
    return ZoneInfo(current_app.config["CLINIC_TIMEZONE"])


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(dt: datetime) -> datetime:
    """Normalise to aware UTC (SQLite returns naive datetimes, stored as UTC)."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def local_day_bounds(day: date) -> tuple[datetime, datetime]:
    """UTC instants for the start of `day` and of the following day, clinic time."""
    tz = clinic_tz()
    start = datetime.combine(day, time.min, tzinfo=tz)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=tz)
    return start.astimezone(timezone.utc), end.astimezone(timezone.utc)


def _overlaps(a_start, a_end, b_start, b_end) -> bool:
    return a_start < b_end and b_start < a_end


# --- Veterinarians ---

class VeterinarianService:
    @staticmethod
    def grant_access(vet_id: str, email: str, password: str | None) -> Veterinarian:
        """Give a professional a login for the vet panel (role "vet")."""
        from app.auth.models import Role, User

        vet = VeterinarianService.get(vet_id)
        if vet.user_id:
            raise ConflictError("This veterinarian already has access")
        email = email.strip().lower()
        user = User.query.filter_by(email=email).first()
        if user:
            if user.role and user.role.name in ("admin", "seller"):
                raise AppError("That email belongs to an admin or seller account")
            if Veterinarian.query.filter_by(user_id=user.id).first():
                raise ConflictError("That user is already linked to another veterinarian")
        elif not password:
            raise AppError("Password is required for a new user")

        role = Role.query.filter_by(name="vet").first()
        if not role:
            role = Role(name="vet", description="Veterinarian (clinic panel)")
            db.session.add(role)
            db.session.flush()
        if not user:
            user = User(email=email, first_name=vet.first_name, last_name=vet.last_name, role_id=role.id)
            user.set_password(password)
            db.session.add(user)
            db.session.flush()
        else:
            user.role_id = role.id
        vet.user_id = user.id
        db.session.commit()
        return vet

    @staticmethod
    def revoke_access(vet_id: str) -> Veterinarian:
        """Unlink the login; the account goes back to a regular customer."""
        from app.auth.models import Role

        vet = VeterinarianService.get(vet_id)
        if vet.user:
            customer = Role.query.filter_by(name="customer").first()
            if customer:
                vet.user.role_id = customer.id
        vet.user_id = None
        db.session.commit()
        return vet

    @staticmethod
    def list_active():
        return (
            Veterinarian.query.filter_by(is_active=True)
            .order_by(Veterinarian.last_name, Veterinarian.first_name)
            .all()
        )

    @staticmethod
    def get_active(vet_id: str) -> Veterinarian:
        vet = Veterinarian.query.filter_by(id=vet_id, is_active=True).first()
        if not vet:
            raise NotFoundError("Veterinarian not found")
        return vet

    @staticmethod
    def get(vet_id: str) -> Veterinarian:
        vet = Veterinarian.get_by_id(vet_id)
        if not vet:
            raise NotFoundError("Veterinarian not found")
        return vet

    @staticmethod
    def list_all():
        return Veterinarian.query.order_by(Veterinarian.last_name, Veterinarian.first_name).all()

    @staticmethod
    def create(data: dict) -> Veterinarian:
        if Veterinarian.query.filter_by(license_number=data["license_number"]).first():
            raise ConflictError("License number already registered")
        vet = Veterinarian(**data)
        return vet.save()

    @staticmethod
    def update(vet_id: str, data: dict) -> Veterinarian:
        vet = VeterinarianService.get(vet_id)
        new_license = data.get("license_number")
        if new_license and new_license != vet.license_number:
            if Veterinarian.query.filter_by(license_number=new_license).first():
                raise ConflictError("License number already registered")
        for key in ("first_name", "last_name", "license_number", "specialty", "bio", "photo_url", "slot_minutes"):
            if key in data:
                setattr(vet, key, data[key])
        return vet.save()

    @staticmethod
    def set_active(vet_id: str, active: bool) -> Veterinarian:
        vet = VeterinarianService.get(vet_id)
        if not active:
            upcoming = AppointmentService.upcoming_for_vet(vet.id).count()
            if upcoming:
                raise ConflictError(
                    f"The veterinarian has {upcoming} upcoming appointment(s); cancel them first"
                )
        vet.is_active = active
        return vet.save()

    @staticmethod
    def delete(vet_id: str) -> None:
        """Hard delete, only for vets without any appointment history.

        Appointments are clinical/commercial records, so a vet who has any
        (even cancelled ones) must be deactivated instead of deleted.
        """
        vet = VeterinarianService.get(vet_id)
        total = Appointment.query.filter_by(vet_id=vet.id).count()
        if total:
            raise ConflictError(
                f"The veterinarian has {total} appointment(s) on record; deactivate instead of deleting"
            )
        vet.delete()  # schedules and time off cascade

    @staticmethod
    def replace_schedule(vet_id: str, blocks: list[dict]) -> Veterinarian:
        vet = VeterinarianService.get(vet_id)

        by_day: dict[int, list[dict]] = {}
        for block in blocks:
            by_day.setdefault(block["weekday"], []).append(block)
        for day_blocks in by_day.values():
            day_blocks.sort(key=lambda b: b["start_time"])
            for prev, cur in zip(day_blocks, day_blocks[1:]):
                if cur["start_time"] < prev["end_time"]:
                    raise AppError("Schedule blocks overlap on the same day")

        vet.schedules = [
            VetSchedule(weekday=b["weekday"], start_time=b["start_time"], end_time=b["end_time"])
            for b in blocks
        ]
        return vet.save()

    @staticmethod
    def list_time_off(vet_id: str):
        VeterinarianService.get(vet_id)
        return (
            VetTimeOff.query.filter(VetTimeOff.vet_id == vet_id, VetTimeOff.end_at > now_utc())
            .order_by(VetTimeOff.start_at)
            .all()
        )

    @staticmethod
    def add_time_off(vet_id: str, data: dict) -> VetTimeOff:
        VeterinarianService.get(vet_id)
        start, end = as_utc(data["start_at"]), as_utc(data["end_at"])
        clashing = Appointment.query.filter(
            Appointment.vet_id == vet_id,
            Appointment.status == Appointment.Status.CONFIRMED,
            Appointment.start_at < end,
            Appointment.end_at > start,
        ).count()
        if clashing:
            raise ConflictError(
                f"{clashing} confirmed appointment(s) fall in that period; cancel them first"
            )
        off = VetTimeOff(vet_id=vet_id, start_at=start, end_at=end, reason=data.get("reason"))
        return off.save()

    @staticmethod
    def delete_time_off(time_off_id: str) -> None:
        off = VetTimeOff.get_by_id(time_off_id)
        if not off:
            raise NotFoundError("Time off not found")
        off.delete()


# --- Availability ---

class AvailabilityService:
    @staticmethod
    def _bookable_range() -> tuple[date, date]:
        today = now_utc().astimezone(clinic_tz()).date()
        return today, today + timedelta(days=current_app.config["APPOINTMENT_BOOKING_WINDOW_DAYS"])

    @staticmethod
    def free_slots(vet: Veterinarian, date_from: date, date_to: date) -> dict[date, list[tuple]]:
        """Bookable (start, end) UTC pairs per clinic-local day, inclusive range."""
        first_day, last_day = AvailabilityService._bookable_range()
        date_from = max(date_from, first_day)
        date_to = min(date_to, last_day, date_from + timedelta(days=MAX_RANGE_DAYS - 1))
        if date_to < date_from:
            return {}

        range_start, _ = local_day_bounds(date_from)
        _, range_end = local_day_bounds(date_to)
        earliest = now_utc() + timedelta(minutes=current_app.config["APPOINTMENT_MIN_LEAD_MINUTES"])

        busy = [
            (as_utc(s), as_utc(e))
            for s, e in db.session.query(Appointment.start_at, Appointment.end_at).filter(
                Appointment.vet_id == vet.id,
                Appointment.status != Appointment.Status.CANCELLED,
                Appointment.start_at < range_end,
                Appointment.end_at > range_start,
            )
        ]
        busy += [
            (as_utc(s), as_utc(e))
            for s, e in db.session.query(VetTimeOff.start_at, VetTimeOff.end_at).filter(
                VetTimeOff.vet_id == vet.id,
                VetTimeOff.start_at < range_end,
                VetTimeOff.end_at > range_start,
            )
        ]

        tz = clinic_tz()
        duration = timedelta(minutes=vet.slot_minutes)
        days: dict[date, list[tuple]] = {}
        day = date_from
        while day <= date_to:
            slots = []
            for block in vet.schedules:
                if block.weekday != day.weekday():
                    continue
                cursor = datetime.combine(day, block.start_time, tzinfo=tz)
                block_end = datetime.combine(day, block.end_time, tzinfo=tz)
                while cursor + duration <= block_end:
                    start = cursor.astimezone(timezone.utc)
                    end = (cursor + duration).astimezone(timezone.utc)
                    if start >= earliest and not any(_overlaps(start, end, b, e) for b, e in busy):
                        slots.append((start, end))
                    cursor += duration
            days[day] = sorted(slots)
            day += timedelta(days=1)
        return days

    @staticmethod
    def get_availability(vet_id: str, date_from: date, date_to: date) -> dict:
        vet = VeterinarianService.get_active(vet_id)
        days = AvailabilityService.free_slots(vet, date_from, date_to)
        first_day, last_day = AvailabilityService._bookable_range()
        return {
            "vet_id": vet.id,
            "timezone": current_app.config["CLINIC_TIMEZONE"],
            "slot_minutes": vet.slot_minutes,
            "cancel_min_hours": current_app.config["APPOINTMENT_CANCEL_MIN_HOURS"],
            "bookable_from": first_day.isoformat(),
            "bookable_until": last_day.isoformat(),
            "days": [
                {
                    "date": day.isoformat(),
                    "slots": [{"start": s.isoformat(), "end": e.isoformat()} for s, e in slots],
                }
                for day, slots in days.items()
            ],
        }

    @staticmethod
    def require_free_slot(vet: Veterinarian, start: datetime) -> datetime:
        """Return the slot's end if `start` is currently bookable, else raise 409."""
        day = start.astimezone(clinic_tz()).date()
        for slot_start, slot_end in AvailabilityService.free_slots(vet, day, day).get(day, []):
            if slot_start == start:
                return slot_end
        raise ConflictError("That time slot is no longer available")


# --- Appointments ---

class AppointmentService:
    @staticmethod
    def client_can_modify(appt: Appointment) -> bool:
        """Clients may cancel/reschedule confirmed appointments up to N hours before."""
        if appt.status != Appointment.Status.CONFIRMED:
            return False
        limit = timedelta(hours=current_app.config["APPOINTMENT_CANCEL_MIN_HOURS"])
        return as_utc(appt.start_at) - now_utc() >= limit

    @staticmethod
    def _lock_vet(vet_id: str) -> Veterinarian:
        vet = (
            Veterinarian.query.filter_by(id=vet_id, is_active=True)
            .with_for_update()
            .first()
        )
        if not vet:
            raise NotFoundError("Veterinarian not found")
        return vet

    @staticmethod
    def _check_user_conflicts(user_id: str, start: datetime, end: datetime, exclude_id: str = None):
        query = Appointment.query.filter(
            Appointment.user_id == user_id,
            Appointment.status == Appointment.Status.CONFIRMED,
            Appointment.start_at < end,
            Appointment.end_at > start,
        )
        if exclude_id:
            query = query.filter(Appointment.id != exclude_id)
        if query.first():
            raise ConflictError("You already have an appointment at that time")

    @staticmethod
    def _new_code() -> str:
        while True:
            code = "T-" + "".join(secrets.choice(_CODE_ALPHABET) for _ in range(6))
            if not Appointment.query.filter_by(code=code).first():
                return code

    @staticmethod
    def _commit_or_conflict() -> None:
        try:
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            raise ConflictError("That time slot is no longer available")

    @staticmethod
    def book(user_id: str, data: dict) -> Appointment:
        start = as_utc(data["start_at"])
        vet = AppointmentService._lock_vet(data["vet_id"])

        active = Appointment.query.filter(
            Appointment.user_id == user_id,
            Appointment.status == Appointment.Status.CONFIRMED,
            Appointment.start_at > now_utc(),
        ).count()
        max_active = current_app.config["APPOINTMENT_MAX_ACTIVE_PER_USER"]
        if active >= max_active:
            raise AppError(f"You can have at most {max_active} upcoming appointments")

        end = AvailabilityService.require_free_slot(vet, start)
        AppointmentService._check_user_conflicts(user_id, start, end)

        pet = AppointmentService._pet_for_booking(user_id, data.get("pet_id"))
        if pet:
            data = {**data, **AppointmentService._pet_snapshot(pet)}

        appt = Appointment(
            code=AppointmentService._new_code(),
            vet_id=vet.id,
            user_id=user_id,
            start_at=start,
            end_at=end,
            status=Appointment.Status.CONFIRMED,
            owner_name=data["owner_name"].strip(),
            owner_phone=data["owner_phone"].strip(),
            owner_email=data["owner_email"].strip().lower(),
            pet_id=pet.id if pet else None,
            pet_name=data["pet_name"].strip(),
            pet_type=data["pet_type"],
            pet_breed=(data.get("pet_breed") or "").strip() or None,
            pet_age_years=data.get("pet_age_years"),
            reason=(data.get("reason") or "").strip() or None,
        )
        db.session.add(appt)
        AppointmentService._commit_or_conflict()

        emit(AppointmentBookedEvent(appointment_id=appt.id, user_id=user_id))
        return appt

    @staticmethod
    def _pet_for_booking(user_id: str, pet_id: str | None):
        if not pet_id:
            return None
        from app.pets.models import Pet

        pet = Pet.query.filter_by(id=pet_id, owner_id=user_id, status=Pet.Status.ACTIVE).first()
        if not pet:
            raise AppError("Invalid pet")
        return pet

    @staticmethod
    def _pet_snapshot(pet) -> dict:
        age = None
        if pet.birth_date:
            today = date.today()
            age = today.year - pet.birth_date.year - ((today.month, today.day) < (pet.birth_date.month, pet.birth_date.day))
        return {"pet_name": pet.name, "pet_type": pet.species, "pet_breed": pet.breed, "pet_age_years": age}

    @staticmethod
    def get_for_user(appointment_id: str, user_id: str) -> Appointment:
        appt = Appointment.query.filter_by(id=appointment_id, user_id=user_id).first()
        if not appt:
            raise NotFoundError("Appointment not found")
        return appt

    @staticmethod
    def list_for_user(user_id: str, scope: str = "upcoming"):
        query = Appointment.query.filter_by(user_id=user_id)
        if scope == "past":
            return query.filter(
                (Appointment.start_at <= now_utc())
                | (Appointment.status != Appointment.Status.CONFIRMED)
            ).order_by(Appointment.start_at.desc())
        return query.filter(
            Appointment.start_at > now_utc(),
            Appointment.status == Appointment.Status.CONFIRMED,
        ).order_by(Appointment.start_at.asc())

    @staticmethod
    def upcoming_for_vet(vet_id: str):
        return Appointment.query.filter(
            Appointment.vet_id == vet_id,
            Appointment.status == Appointment.Status.CONFIRMED,
            Appointment.start_at > now_utc(),
        )

    @staticmethod
    def _cancel(appt: Appointment, by: str, reason: str = None) -> Appointment:
        appt.status = Appointment.Status.CANCELLED
        appt.cancelled_at = now_utc()
        appt.cancelled_by = by
        appt.cancel_reason = (reason or "").strip() or None
        db.session.commit()
        emit(AppointmentCancelledEvent(appointment_id=appt.id, user_id=appt.user_id, cancelled_by=by))
        return appt

    @staticmethod
    def cancel_by_client(appointment_id: str, user_id: str, reason: str = None) -> Appointment:
        appt = AppointmentService.get_for_user(appointment_id, user_id)
        if not AppointmentService.client_can_modify(appt):
            hours = current_app.config["APPOINTMENT_CANCEL_MIN_HOURS"]
            raise AppError(f"Appointments can only be cancelled up to {hours} hours in advance")
        return AppointmentService._cancel(appt, "client", reason)

    @staticmethod
    def reschedule(appointment_id: str, user_id: str, data: dict) -> Appointment:
        appt = AppointmentService.get_for_user(appointment_id, user_id)
        if not AppointmentService.client_can_modify(appt):
            hours = current_app.config["APPOINTMENT_CANCEL_MIN_HOURS"]
            raise AppError(f"Appointments can only be rescheduled up to {hours} hours in advance")

        start = as_utc(data["start_at"])
        vet = AppointmentService._lock_vet(data.get("vet_id") or appt.vet_id)
        end = AvailabilityService.require_free_slot(vet, start)
        AppointmentService._check_user_conflicts(user_id, start, end, exclude_id=appt.id)

        previous = as_utc(appt.start_at)
        appt.vet_id, appt.start_at, appt.end_at = vet.id, start, end
        appt.reminder_sent_at = None
        AppointmentService._commit_or_conflict()

        emit(AppointmentRescheduledEvent(
            appointment_id=appt.id,
            user_id=user_id,
            previous_start_at=previous.isoformat(),
        ))
        return appt

    # --- Clinic side ---

    @staticmethod
    def list_all(filters: dict):
        query = Appointment.query
        if filters.get("vet_id"):
            query = query.filter(Appointment.vet_id == filters["vet_id"])
        if filters.get("status"):
            query = query.filter(Appointment.status == filters["status"])
        if filters.get("date_from"):
            query = query.filter(Appointment.start_at >= local_day_bounds(filters["date_from"])[0])
        if filters.get("date_to"):
            query = query.filter(Appointment.start_at < local_day_bounds(filters["date_to"])[1])
        if filters.get("search"):
            term = f"%{filters['search']}%"
            query = query.filter(
                Appointment.code.ilike(term)
                | Appointment.owner_name.ilike(term)
                | Appointment.pet_name.ilike(term)
            )
        return query.order_by(Appointment.start_at.asc())

    @staticmethod
    def get(appointment_id: str) -> Appointment:
        appt = Appointment.get_by_id(appointment_id)
        if not appt:
            raise NotFoundError("Appointment not found")
        return appt

    @staticmethod
    def cancel_by_clinic(appointment_id: str, reason: str = None) -> Appointment:
        appt = AppointmentService.get(appointment_id)
        if appt.status != Appointment.Status.CONFIRMED:
            raise AppError("Only confirmed appointments can be cancelled")
        return AppointmentService._cancel(appt, "clinic", reason)

    @staticmethod
    def update_by_clinic(appointment_id: str, data: dict) -> Appointment:
        appt = AppointmentService.get(appointment_id)
        if "status" in data:
            if appt.status != Appointment.Status.CONFIRMED:
                raise AppError("Only confirmed appointments can be closed")
            if as_utc(appt.start_at) > now_utc():
                raise AppError("The appointment hasn't started yet")
            appt.status = data["status"]
        if "admin_notes" in data:
            appt.admin_notes = data["admin_notes"]
        db.session.commit()
        return appt
