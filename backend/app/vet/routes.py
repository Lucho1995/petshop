from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity
from marshmallow import fields

from app.appointments.schemas import AdminAppointmentSchema, admin_update_appointment_schema
from app.appointments.schemas import VeterinarianSchema
from app.extensions import limiter
from app.pets.schemas import (
    PetSchema,
    pet_schema,
    pets_schema,
    vaccination_input_schema,
    vaccination_schema,
    vaccination_update_schema,
    vaccinations_schema,
)
from app.shared.decorators import vet_required
from app.shared.errors import AppError
from app.shared.pagination import paginate
from app.vet.services import VetService

vet_bp = Blueprint("vet", __name__)


class VetAppointmentSchema(AdminAppointmentSchema):
    """Clinic view of an appointment, with a summary of the pet's profile."""

    pet = fields.Method("get_pet")

    def get_pet(self, appt):
        if not appt.pet:
            return None
        p = PetSchema(only=("id", "name", "species", "breed", "age", "birth_date_estimated", "photo_url",
                            "allergies", "conditions", "status"))
        return p.dump(appt.pet)


vet_appointment_schema = VetAppointmentSchema()
vet_appointments_schema = VetAppointmentSchema(many=True)


def _vet():
    return VetService.current(get_jwt_identity())


def _json_body() -> dict:
    return request.get_json(silent=True) or {}


@vet_bp.route("/me", methods=["GET"])
@vet_required
def me():
    return jsonify(VeterinarianSchema().dump(_vet())), 200


@vet_bp.route("/agenda", methods=["GET"])
@vet_required
def agenda():
    scope = request.args.get("scope", "upcoming")
    if scope not in ("upcoming", "past"):
        raise AppError("'scope' must be 'upcoming' or 'past'")
    return jsonify(paginate(VetService.agenda(_vet(), scope), vet_appointments_schema)), 200


@vet_bp.route("/appointments/<appointment_id>", methods=["PUT"])
@vet_required
def close_appointment(appointment_id):
    data = admin_update_appointment_schema.load(_json_body())
    return jsonify(vet_appointment_schema.dump(VetService.close_appointment(_vet(), appointment_id, data))), 200


@vet_bp.route("/appointments/<appointment_id>/pet", methods=["POST"])
@vet_required
def create_profile(appointment_id):
    pet = VetService.create_profile_from_appointment(_vet(), appointment_id)
    return jsonify(pet_schema.dump(pet)), 201


@vet_bp.route("/patients", methods=["GET"])
@vet_required
def patients():
    return jsonify(pets_schema.dump(VetService.patients(_vet()))), 200


@vet_bp.route("/patients/<pet_id>", methods=["GET"])
@vet_required
def patient(pet_id):
    vet = _vet()
    pet = VetService.get_patient(vet, pet_id)
    return jsonify({
        "pet": pet_schema.dump(pet),
        "owner": {"name": f"{pet.owner.first_name} {pet.owner.last_name}", "email": pet.owner.email,
                  "phone": pet.owner.phone},
        "vaccinations": vaccinations_schema.dump(VetService.vaccinations(pet).all()),
        "appointments": vet_appointments_schema.dump(VetService.patient_appointments(vet, pet).limit(50).all()),
    }), 200


@vet_bp.route("/patients/<pet_id>/vaccinations", methods=["POST"])
@limiter.limit("120/hour")
@vet_required
def add_vaccination(pet_id):
    data = vaccination_input_schema.load(_json_body())
    v = VetService.add_vaccination(_vet(), get_jwt_identity(), pet_id, data)
    return jsonify(vaccination_schema.dump(v)), 201


@vet_bp.route("/vaccinations/<vaccination_id>", methods=["PUT"])
@vet_required
def update_vaccination(vaccination_id):
    data = vaccination_update_schema.load(_json_body())
    return jsonify(vaccination_schema.dump(VetService.update_vaccination(_vet(), vaccination_id, data))), 200


@vet_bp.route("/vaccinations/<vaccination_id>", methods=["DELETE"])
@vet_required
def delete_vaccination(vaccination_id):
    VetService.delete_vaccination(_vet(), vaccination_id)
    return "", 204
