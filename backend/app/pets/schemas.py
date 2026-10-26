from datetime import date

from marshmallow import ValidationError, fields, validate, validates, validates_schema

from app.extensions import ma
from app.pets.models import Pet, PetVaccination


def _age(birth_date: date | None) -> dict | None:
    if not birth_date:
        return None
    today = date.today()
    months = (today.year - birth_date.year) * 12 + (today.month - birth_date.month)
    if today.day < birth_date.day:
        months -= 1
    months = max(months, 0)
    return {"years": months // 12, "months": months % 12}


class PetSchema(ma.Schema):
    id = fields.String(dump_only=True)
    name = fields.String()
    species = fields.String()
    breed = fields.String()
    sex = fields.String()
    birth_date = fields.Date()
    birth_date_estimated = fields.Boolean()
    age = fields.Method("get_age")
    weight_kg = fields.Decimal(as_string=True)
    color = fields.String()
    neutered = fields.Boolean(allow_none=True)
    microchip = fields.String()
    allergies = fields.String()
    conditions = fields.String()
    notes = fields.String()
    status = fields.String()
    photo_url = fields.Method("get_photo_url")
    next_appointment = fields.Method("get_next_appointment")
    created_at = fields.DateTime(dump_only=True)

    def get_age(self, pet):
        return _age(pet.birth_date)

    def get_photo_url(self, pet):
        if not pet.photo_key:
            return None
        # The key changes on every upload, so it doubles as a cache buster
        version = pet.photo_key.rsplit("/", 1)[-1].split(".")[0]
        return f"/api/v1/pets/{pet.id}/photo?v={version}"

    def get_next_appointment(self, pet):
        from app.pets.services import PetService

        appt = PetService.next_appointment(pet)
        if not appt:
            return None
        return {"id": appt.id, "start_at": appt.start_at.isoformat(), "vet_name": appt.vet.full_name}


class PetInputSchema(ma.Schema):
    name = fields.String(required=True, validate=validate.Length(min=1, max=60))
    species = fields.String(required=True, validate=validate.OneOf(Pet.SPECIES))
    breed = fields.String(allow_none=True, validate=validate.Length(max=100))
    sex = fields.String(load_default="unknown", validate=validate.OneOf(Pet.SEXES))
    birth_date = fields.Date(allow_none=True)
    birth_date_estimated = fields.Boolean(load_default=False)
    weight_kg = fields.Decimal(allow_none=True, places=2, validate=validate.Range(min=0, max=500, min_inclusive=False))
    color = fields.String(allow_none=True, validate=validate.Length(max=60))
    neutered = fields.Boolean(allow_none=True)
    microchip = fields.String(allow_none=True, validate=validate.Regexp(r"^[0-9A-Za-z-]{0,30}$"))
    allergies = fields.String(allow_none=True, validate=validate.Length(max=1000))
    conditions = fields.String(allow_none=True, validate=validate.Length(max=1000))
    notes = fields.String(allow_none=True, validate=validate.Length(max=2000))
    status = fields.String(validate=validate.OneOf(Pet.STATUSES))

    @validates("birth_date")
    def check_birth_date(self, value, **kwargs):
        if value is None:
            return
        today = date.today()
        if value > today:
            raise ValidationError("Birth date can't be in the future")
        if value.year < today.year - 60:
            raise ValidationError("Birth date is too far in the past")


pet_schema = PetSchema()
pets_schema = PetSchema(many=True)
pet_input_schema = PetInputSchema()
pet_update_schema = PetInputSchema(partial=True)


DUE_SOON_DAYS = 30


class VaccinationSchema(ma.Schema):
    id = fields.String()
    kind = fields.String()
    name = fields.String()
    applied_on = fields.Date()
    next_due_on = fields.Date()
    due_status = fields.Method("get_due_status")
    batch = fields.String()
    notes = fields.String()
    veterinarian_id = fields.String()
    vet_name = fields.Method("get_vet_name")
    vet_license = fields.Method("get_vet_license")
    appointment_id = fields.String()
    created_at = fields.DateTime()

    def get_due_status(self, v):
        """None (no next dose), "ok", "soon" (within 30 days) or "overdue"."""
        if not v.next_due_on:
            return None
        days = (v.next_due_on - date.today()).days
        return "overdue" if days < 0 else "soon" if days <= DUE_SOON_DAYS else "ok"

    def get_vet_name(self, v):
        return v.vet.full_name if v.vet else None

    def get_vet_license(self, v):
        return v.vet.license_number if v.vet else None


class VaccinationInputSchema(ma.Schema):
    kind = fields.String(load_default="vaccine", validate=validate.OneOf(PetVaccination.KINDS))
    name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    applied_on = fields.Date(required=True)
    next_due_on = fields.Date(allow_none=True)
    batch = fields.String(allow_none=True, validate=validate.Length(max=50))
    notes = fields.String(allow_none=True, validate=validate.Length(max=1000))
    appointment_id = fields.String(allow_none=True, validate=validate.Length(max=36))

    @validates_schema
    def check_dates(self, data, **kwargs):
        applied, due = data.get("applied_on"), data.get("next_due_on")
        if applied and applied > date.today():
            raise ValidationError({"applied_on": ["Can't be in the future"]})
        if applied and applied.year < date.today().year - 60:
            raise ValidationError({"applied_on": ["Too far in the past"]})
        if applied and due and due <= applied:
            raise ValidationError({"next_due_on": ["Must be after the application date"]})


vaccination_schema = VaccinationSchema()
vaccinations_schema = VaccinationSchema(many=True)
vaccination_input_schema = VaccinationInputSchema()
vaccination_update_schema = VaccinationInputSchema(partial=True)
