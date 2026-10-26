from datetime import timezone

from marshmallow import fields, validate, validates_schema, ValidationError

from app.extensions import ma
from app.appointments.models import Appointment


class UTCDateTime(fields.AwareDateTime):
    """Requires an offset on input; always serialises with one (SQLite hands
    back naive values, which are UTC)."""

    def _serialize(self, value, attr, obj, **kwargs):
        if value is not None and value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return super()._serialize(value, attr, obj, **kwargs)


PHONE = validate.Regexp(r"^[0-9+()\-\s]{6,30}$", error="Invalid phone number")


# --- Veterinarians ---

class ScheduleBlockSchema(ma.Schema):
    id = fields.String(dump_only=True)
    weekday = fields.Integer(required=True, validate=validate.Range(min=0, max=6))
    start_time = fields.Time(required=True, format="%H:%M")
    end_time = fields.Time(required=True, format="%H:%M")

    @validates_schema
    def check_range(self, data, **kwargs):
        if data["end_time"] <= data["start_time"]:
            raise ValidationError("end_time must be after start_time", "end_time")


class VeterinarianSchema(ma.Schema):
    """Public profile of a vet."""

    id = fields.String(dump_only=True)
    first_name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    last_name = fields.String(required=True, validate=validate.Length(min=1, max=100))
    full_name = fields.String(dump_only=True)
    license_number = fields.String(required=True, validate=validate.Length(min=1, max=50))
    specialty = fields.String(allow_none=True, validate=validate.Length(max=100))
    bio = fields.String(allow_none=True, validate=validate.Length(max=2000))
    photo_url = fields.Url(allow_none=True, schemes={"https"}, validate=validate.Length(max=500))
    slot_minutes = fields.Integer(load_default=60, validate=validate.Range(min=15, max=180))
    is_active = fields.Boolean(dump_only=True)
    schedules = fields.List(fields.Nested(ScheduleBlockSchema), dump_only=True)


class AdminVeterinarianSchema(VeterinarianSchema):
    """Admin view: adds booking stats used to decide deactivate vs delete."""

    upcoming_appointments = fields.Method("get_upcoming")
    total_appointments = fields.Method("get_total")
    access_email = fields.Method("get_access_email")

    def get_access_email(self, obj):
        return obj.user.email if obj.user else None

    def get_upcoming(self, obj):
        from app.appointments.services import AppointmentService

        return AppointmentService.upcoming_for_vet(obj.id).count()

    def get_total(self, obj):
        return Appointment.query.filter_by(vet_id=obj.id).count()


class TimeOffSchema(ma.Schema):
    id = fields.String(dump_only=True)
    start_at = UTCDateTime(required=True)
    end_at = UTCDateTime(required=True)
    reason = fields.String(allow_none=True, validate=validate.Length(max=200))

    @validates_schema
    def check_range(self, data, **kwargs):
        if data["end_at"] <= data["start_at"]:
            raise ValidationError("end_at must be after start_at", "end_at")


# --- Appointments ---

class VetSummarySchema(ma.Schema):
    id = fields.String()
    full_name = fields.String()
    specialty = fields.String()


class AppointmentSchema(ma.Schema):
    """What the client sees of their own appointment."""

    id = fields.String()
    code = fields.String()
    vet = fields.Nested(VetSummarySchema)
    start_at = UTCDateTime()
    end_at = UTCDateTime()
    status = fields.String()
    owner_name = fields.String()
    owner_phone = fields.String()
    owner_email = fields.String()
    pet_id = fields.String()
    pet_name = fields.String()
    pet_type = fields.String()
    pet_breed = fields.String()
    pet_age_years = fields.Integer()
    reason = fields.String()
    cancelled_at = UTCDateTime()
    cancelled_by = fields.String()
    cancel_reason = fields.String()
    created_at = UTCDateTime()
    can_modify = fields.Method("get_can_modify")

    def get_can_modify(self, obj):
        from app.appointments.services import AppointmentService

        return AppointmentService.client_can_modify(obj)


class AdminAppointmentSchema(AppointmentSchema):
    user_id = fields.String()
    admin_notes = fields.String()


class BookAppointmentSchema(ma.Schema):
    vet_id = fields.String(required=True, validate=validate.Length(max=36))
    start_at = UTCDateTime(required=True)
    owner_name = fields.String(required=True, validate=validate.Length(min=2, max=200))
    owner_phone = fields.String(required=True, validate=PHONE)
    owner_email = fields.Email(required=True, validate=validate.Length(max=255))
    # Either pick one of my pets (pet_id) or type the pet's data
    pet_id = fields.String(allow_none=True, validate=validate.Length(max=36))
    pet_name = fields.String(allow_none=True, validate=validate.Length(min=1, max=100))
    pet_type = fields.String(allow_none=True, validate=validate.OneOf(Appointment.PET_TYPES))
    pet_breed = fields.String(allow_none=True, validate=validate.Length(max=100))
    pet_age_years = fields.Integer(allow_none=True, validate=validate.Range(min=0, max=50))
    reason = fields.String(allow_none=True, validate=validate.Length(max=1000))

    @validates_schema
    def require_pet(self, data, **kwargs):
        if not data.get("pet_id"):
            missing = {k: ["Missing data for required field."] for k in ("pet_name", "pet_type") if not data.get(k)}
            if missing:
                raise ValidationError(missing)


class RescheduleSchema(ma.Schema):
    start_at = UTCDateTime(required=True)
    vet_id = fields.String(validate=validate.Length(max=36))  # optional: change professional


class CancelSchema(ma.Schema):
    reason = fields.String(allow_none=True, validate=validate.Length(max=300))


class AdminUpdateAppointmentSchema(ma.Schema):
    status = fields.String(validate=validate.OneOf([
        Appointment.Status.COMPLETED,
        Appointment.Status.NO_SHOW,
    ]))
    admin_notes = fields.String(allow_none=True, validate=validate.Length(max=2000))


veterinarian_schema = VeterinarianSchema()
veterinarians_schema = VeterinarianSchema(many=True)
admin_veterinarian_schema = AdminVeterinarianSchema()
admin_veterinarians_schema = AdminVeterinarianSchema(many=True)
schedule_blocks_schema = ScheduleBlockSchema(many=True)
time_off_schema = TimeOffSchema()
time_offs_schema = TimeOffSchema(many=True)
appointment_schema = AppointmentSchema()
appointments_schema = AppointmentSchema(many=True)
admin_appointment_schema = AdminAppointmentSchema()
admin_appointments_schema = AdminAppointmentSchema(many=True)
book_appointment_schema = BookAppointmentSchema()
reschedule_schema = RescheduleSchema()
cancel_schema = CancelSchema()
admin_update_appointment_schema = AdminUpdateAppointmentSchema()


class VetAccessSchema(ma.Schema):
    email = fields.Email(required=True, validate=validate.Length(max=255))
    # Required only when the email doesn't belong to an existing user
    password = fields.String(load_default=None, validate=validate.Length(min=10, max=128))


vet_access_schema = VetAccessSchema()
