from flask import Blueprint, Response, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required

from app.appointments.schemas import appointments_schema
from app.extensions import limiter
from app.pets.models import Pet
from app.pets.schemas import pet_input_schema, pet_schema, pet_update_schema, pets_schema, vaccinations_schema
from app.pets.services import PetService
from app.shared.decorators import admin_required, is_admin
from app.shared.errors import AppError
from app.shared.uploads import _validate_file

pets_bp = Blueprint("pets", __name__)


def _json_body() -> dict:
    return request.get_json(silent=True) or {}


# --- Owner ---

@pets_bp.route("", methods=["GET"])
@jwt_required()
def list_pets():
    status = request.args.get("status")
    if status and status not in Pet.STATUSES:
        raise AppError("Invalid status")
    return jsonify(pets_schema.dump(PetService.list_for_owner(get_jwt_identity(), status))), 200


@pets_bp.route("", methods=["POST"])
@limiter.limit("30/hour")
@jwt_required()
def create_pet():
    pet = PetService.create(get_jwt_identity(), pet_input_schema.load(_json_body()))
    return jsonify(pet_schema.dump(pet)), 201


@pets_bp.route("/<pet_id>", methods=["GET"])
@jwt_required()
def get_pet(pet_id):
    return jsonify(pet_schema.dump(PetService.get_for_owner(pet_id, get_jwt_identity()))), 200


@pets_bp.route("/<pet_id>", methods=["PUT"])
@jwt_required()
def update_pet(pet_id):
    pet = PetService.update(pet_id, get_jwt_identity(), pet_update_schema.load(_json_body()))
    return jsonify(pet_schema.dump(pet)), 200


@pets_bp.route("/<pet_id>", methods=["DELETE"])
@jwt_required()
def delete_pet(pet_id):
    PetService.delete(pet_id, get_jwt_identity())
    return "", 204


@pets_bp.route("/<pet_id>/appointments", methods=["GET"])
@jwt_required()
def pet_appointments(pet_id):
    pet = PetService.get_for_owner(pet_id, get_jwt_identity())
    return jsonify(appointments_schema.dump(PetService.appointments(pet).limit(50).all())), 200


@pets_bp.route("/<pet_id>/vaccinations", methods=["GET"])
@jwt_required()
def pet_vaccinations(pet_id):
    """Read-only for owners: vaccines are recorded by the treating vet."""
    from app.vet.services import VetService

    pet = PetService.get_for_owner(pet_id, get_jwt_identity())
    return jsonify(vaccinations_schema.dump(VetService.vaccinations(pet).all())), 200


# --- Photo (private: streamed after an ownership check, never a public URL) ---

@pets_bp.route("/<pet_id>/photo", methods=["POST"])
@limiter.limit("20/hour")
@jwt_required()
def upload_photo(pet_id):
    data, _, _ = _validate_file(request.files.get("file"))
    pet = PetService.set_photo(pet_id, get_jwt_identity(), data)
    return jsonify(pet_schema.dump(pet)), 200


@pets_bp.route("/<pet_id>/photo", methods=["DELETE"])
@jwt_required()
def delete_photo(pet_id):
    return jsonify(pet_schema.dump(PetService.remove_photo(pet_id, get_jwt_identity()))), 200


@pets_bp.route("/<pet_id>/photo", methods=["GET"])
@jwt_required()
def get_photo(pet_id):
    # Owner, an admin, or a vet who has this pet as a patient
    if is_admin():
        pet = PetService.get(pet_id)
    elif get_jwt().get("role") == "vet":
        from app.vet.services import VetService

        pet = VetService.get_patient(VetService.current(get_jwt_identity()), pet_id)
    else:
        pet = PetService.get_for_owner(pet_id, get_jwt_identity())
    resp = Response(PetService.photo_bytes(pet), mimetype="image/webp")
    # Private: browsers may cache it, shared caches/CDNs must not
    resp.headers["Cache-Control"] = "private, max-age=86400"
    return resp


# --- Admin ---

@pets_bp.route("/admin/users/<user_id>", methods=["GET"])
@admin_required
def admin_user_pets(user_id):
    return jsonify(pets_schema.dump(PetService.list_for_owner(user_id))), 200
