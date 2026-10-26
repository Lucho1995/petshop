from datetime import date

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity

from app.appointments.models import Appointment
from app.appointments.schemas import (
    veterinarian_schema,
    veterinarians_schema,
    admin_veterinarian_schema,
    admin_veterinarians_schema,
    schedule_blocks_schema,
    time_off_schema,
    time_offs_schema,
    appointment_schema,
    appointments_schema,
    admin_appointment_schema,
    admin_appointments_schema,
    book_appointment_schema,
    reschedule_schema,
    cancel_schema,
    admin_update_appointment_schema,
    vet_access_schema,
)
from app.appointments.services import (
    AppointmentService,
    AvailabilityService,
    VeterinarianService,
)
from app.extensions import limiter
from app.shared.decorators import admin_required
from app.shared.errors import AppError
from app.shared.pagination import paginate

appointments_bp = Blueprint("appointments", __name__)


def _date_arg(name: str, required: bool = False):
    value = request.args.get(name)
    if not value:
        if required:
            raise AppError(f"'{name}' is required (YYYY-MM-DD)")
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise AppError(f"'{name}' must be a date (YYYY-MM-DD)")


def _json_body() -> dict:
    return request.get_json(silent=True) or {}


# --- Public: professionals and availability ---

@appointments_bp.route("/veterinarians", methods=["GET"])
def list_veterinarians():
    return jsonify(veterinarians_schema.dump(VeterinarianService.list_active())), 200


@appointments_bp.route("/veterinarians/<vet_id>", methods=["GET"])
def get_veterinarian(vet_id):
    return jsonify(veterinarian_schema.dump(VeterinarianService.get_active(vet_id))), 200


@appointments_bp.route("/veterinarians/<vet_id>/availability", methods=["GET"])
@limiter.limit("60/minute")
@jwt_required()  # booking is for logged-in users only, from the first step
def get_availability(vet_id):
    date_from = _date_arg("from", required=True)
    date_to = _date_arg("to", required=True)
    if date_to < date_from:
        raise AppError("'to' must be on or after 'from'")
    return jsonify(AvailabilityService.get_availability(vet_id, date_from, date_to)), 200


# --- Client: own appointments ---

@appointments_bp.route("", methods=["POST"])
@limiter.limit("10/hour")
@jwt_required()
def book_appointment():
    data = book_appointment_schema.load(_json_body())
    appt = AppointmentService.book(get_jwt_identity(), data)
    return jsonify(appointment_schema.dump(appt)), 201


@appointments_bp.route("/mine", methods=["GET"])
@jwt_required()
def my_appointments():
    scope = request.args.get("scope", "upcoming")
    if scope not in ("upcoming", "past"):
        raise AppError("'scope' must be 'upcoming' or 'past'")
    query = AppointmentService.list_for_user(get_jwt_identity(), scope)
    return jsonify(paginate(query, appointments_schema)), 200


@appointments_bp.route("/<appointment_id>", methods=["GET"])
@jwt_required()
def get_appointment(appointment_id):
    appt = AppointmentService.get_for_user(appointment_id, get_jwt_identity())
    return jsonify(appointment_schema.dump(appt)), 200


@appointments_bp.route("/<appointment_id>/cancel", methods=["POST"])
@limiter.limit("20/hour")
@jwt_required()
def cancel_appointment(appointment_id):
    data = cancel_schema.load(_json_body())
    appt = AppointmentService.cancel_by_client(appointment_id, get_jwt_identity(), data.get("reason"))
    return jsonify(appointment_schema.dump(appt)), 200


@appointments_bp.route("/<appointment_id>/reschedule", methods=["POST"])
@limiter.limit("10/hour")
@jwt_required()
def reschedule_appointment(appointment_id):
    data = reschedule_schema.load(_json_body())
    appt = AppointmentService.reschedule(appointment_id, get_jwt_identity(), data)
    return jsonify(appointment_schema.dump(appt)), 200


# --- Clinic (admin) ---

@appointments_bp.route("/admin/appointments", methods=["GET"])
@admin_required
def admin_list_appointments():
    status = request.args.get("status")
    if status and status not in vars(Appointment.Status).values():
        raise AppError("Invalid status filter")
    filters = {
        "vet_id": request.args.get("vet_id"),
        "status": status,
        "date_from": _date_arg("date_from"),
        "date_to": _date_arg("date_to"),
        "search": (request.args.get("search") or "").strip()[:100],
    }
    query = AppointmentService.list_all(filters)
    return jsonify(paginate(query, admin_appointments_schema)), 200


@appointments_bp.route("/admin/appointments/<appointment_id>", methods=["PUT"])
@admin_required
def admin_update_appointment(appointment_id):
    data = admin_update_appointment_schema.load(_json_body())
    appt = AppointmentService.update_by_clinic(appointment_id, data)
    return jsonify(admin_appointment_schema.dump(appt)), 200


@appointments_bp.route("/admin/appointments/<appointment_id>/cancel", methods=["POST"])
@admin_required
def admin_cancel_appointment(appointment_id):
    data = cancel_schema.load(_json_body())
    appt = AppointmentService.cancel_by_clinic(appointment_id, data.get("reason"))
    return jsonify(admin_appointment_schema.dump(appt)), 200


@appointments_bp.route("/admin/veterinarians", methods=["GET"])
@admin_required
def admin_list_veterinarians():
    return jsonify(admin_veterinarians_schema.dump(VeterinarianService.list_all())), 200


@appointments_bp.route("/admin/veterinarians", methods=["POST"])
@admin_required
def admin_create_veterinarian():
    data = veterinarian_schema.load(_json_body())
    return jsonify(admin_veterinarian_schema.dump(VeterinarianService.create(data))), 201


@appointments_bp.route("/admin/veterinarians/<vet_id>", methods=["GET"])
@admin_required
def admin_get_veterinarian(vet_id):
    return jsonify(admin_veterinarian_schema.dump(VeterinarianService.get(vet_id))), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>", methods=["PUT"])
@admin_required
def admin_update_veterinarian(vet_id):
    data = veterinarian_schema.load(_json_body(), partial=True)
    return jsonify(admin_veterinarian_schema.dump(VeterinarianService.update(vet_id, data))), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>", methods=["DELETE"])
@admin_required
def admin_delete_veterinarian(vet_id):
    VeterinarianService.delete(vet_id)
    return jsonify({"message": "Veterinarian deleted"}), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>/active", methods=["PUT"])
@admin_required
def admin_set_veterinarian_active(vet_id):
    active = _json_body().get("is_active")
    if not isinstance(active, bool):
        raise AppError("'is_active' must be true or false")
    return jsonify(admin_veterinarian_schema.dump(VeterinarianService.set_active(vet_id, active))), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>/access", methods=["PUT"])
@admin_required
def admin_grant_vet_access(vet_id):
    data = vet_access_schema.load(_json_body())
    vet = VeterinarianService.grant_access(vet_id, data["email"], data.get("password"))
    return jsonify(admin_veterinarian_schema.dump(vet)), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>/access", methods=["DELETE"])
@admin_required
def admin_revoke_vet_access(vet_id):
    return jsonify(admin_veterinarian_schema.dump(VeterinarianService.revoke_access(vet_id))), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>/schedule", methods=["PUT"])
@admin_required
def admin_replace_schedule(vet_id):
    blocks = schedule_blocks_schema.load(request.get_json(silent=True) or [])
    vet = VeterinarianService.replace_schedule(vet_id, blocks)
    return jsonify(admin_veterinarian_schema.dump(vet)), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>/time-off", methods=["GET"])
@admin_required
def admin_list_time_off(vet_id):
    return jsonify(time_offs_schema.dump(VeterinarianService.list_time_off(vet_id))), 200


@appointments_bp.route("/admin/veterinarians/<vet_id>/time-off", methods=["POST"])
@admin_required
def admin_add_time_off(vet_id):
    data = time_off_schema.load(_json_body())
    return jsonify(time_off_schema.dump(VeterinarianService.add_time_off(vet_id, data))), 201


@appointments_bp.route("/admin/time-off/<time_off_id>", methods=["DELETE"])
@admin_required
def admin_delete_time_off(time_off_id):
    VeterinarianService.delete_time_off(time_off_id)
    return jsonify({"message": "Time off deleted"}), 200
