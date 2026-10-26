import io
from datetime import date, timedelta
from unittest import mock

import pytest
from PIL import Image

from app.pets.models import Pet
from tests.test_appointments import book, login_client, slot, target_day, vet  # noqa: F401 (fixtures)

TOBY = {"name": "Toby", "species": "dog", "breed": "Mestizo", "sex": "male",
        "birth_date": "2021-03-10", "weight_kg": "12.5", "neutered": True}


@pytest.fixture(autouse=True)
def no_events():
    with mock.patch("app.appointments.services.emit"), mock.patch("app.auth.services.emit"):
        yield


def create(client, **overrides):
    resp = client.post("/api/v1/pets", json={**TOBY, **overrides})
    assert resp.status_code == 201, resp.get_json()
    return resp.get_json()


def jpeg_with_gps() -> bytes:
    """A small JPEG carrying EXIF with GPS info, like a phone photo."""
    img = Image.new("RGB", (1600, 900), "orange")
    exif = Image.Exif()
    exif[0x8825] = {1: "S", 2: (34.0, 36.0, 0.0)}  # GPSInfo: latitude
    exif[0x010F] = "PhoneMaker"
    out = io.BytesIO()
    img.save(out, format="JPEG", exif=exif)
    return out.getvalue()


def upload(client, pet_id, data: bytes, name="foto.jpg"):
    return client.post(f"/api/v1/pets/{pet_id}/photo", data={"file": (io.BytesIO(data), name)},
                       content_type="multipart/form-data")


def test_crud_and_several_pets(app):
    client = login_client(app)
    toby = create(client)
    assert toby["age"]["years"] >= 4 and toby["weight_kg"] == "12.50" and toby["photo_url"] is None
    create(client, name="Mishi", species="cat", birth_date=None)

    pets = client.get("/api/v1/pets").get_json()
    assert [p["name"] for p in pets] == ["Mishi", "Toby"]

    resp = client.put(f"/api/v1/pets/{toby['id']}", json={"name": "  Toby Jr ", "breed": "", "status": "archived"})
    assert resp.status_code == 200
    body = resp.get_json()
    assert body["name"] == "Toby Jr" and body["breed"] is None and body["status"] == "archived"
    assert [p["name"] for p in client.get("/api/v1/pets?status=active").get_json()] == ["Mishi"]

    assert client.delete(f"/api/v1/pets/{toby['id']}").status_code == 204
    assert client.get(f"/api/v1/pets/{toby['id']}").status_code == 404


@pytest.mark.parametrize("payload", [
    {"name": ""},
    {"species": "dragon"},
    {"birth_date": (date.today() + timedelta(days=2)).isoformat()},
    {"weight_kg": "-3"},
    {"microchip": "<script>"},
])
def test_validation(app, payload):
    client = login_client(app)
    assert client.post("/api/v1/pets", json={**TOBY, **payload}).status_code == 422


def test_requires_login(app):
    assert app.test_client().get("/api/v1/pets").status_code == 401


def test_other_users_cannot_touch_my_pets(app):
    owner, other = login_client(app), login_client(app)
    pet = create(owner)
    assert upload(owner, pet["id"], jpeg_with_gps()).status_code == 200

    base = f"/api/v1/pets/{pet['id']}"
    assert other.get(base).status_code == 404
    assert other.put(base, json={"name": "Robado"}).status_code == 404
    assert other.delete(base).status_code == 404
    assert other.get(f"{base}/photo").status_code == 404
    assert upload(other, pet["id"], jpeg_with_gps()).status_code == 404
    assert other.get(f"{base}/appointments").status_code == 404
    assert other.get("/api/v1/pets").get_json() == []
    assert other.get(f"/api/v1/pets/admin/users/{pet['id']}").status_code == 403


def test_photo_is_private_resized_and_stripped(app):
    client = login_client(app)
    pet = create(client)
    resp = upload(client, pet["id"], jpeg_with_gps())
    assert resp.status_code == 200
    url = resp.get_json()["photo_url"]
    assert url.startswith(f"/api/v1/pets/{pet['id']}/photo?v=")

    photo = client.get(url)
    assert photo.status_code == 200 and photo.mimetype == "image/webp"
    assert "private" in photo.headers["Cache-Control"]
    img = Image.open(io.BytesIO(photo.data))
    assert max(img.size) <= 1200
    assert not img.getexif() and "exif" not in img.info  # GPS and maker gone

    # Anonymous visitors can't see it; admins can
    assert app.test_client().get(url).status_code == 401
    assert login_client(app, "admin").get(url).status_code == 200

    # Not an image
    assert upload(client, pet["id"], b"%PDF-1.4 hola", "foto.jpg").status_code == 400

    # Replace, then remove
    assert upload(client, pet["id"], jpeg_with_gps()).get_json()["photo_url"] != url
    assert client.delete(f"/api/v1/pets/{pet['id']}/photo").get_json()["photo_url"] is None


def test_active_pets_limit(app):
    client = login_client(app)
    for i in range(Pet.MAX_ACTIVE_PER_USER):
        create(client, name=f"Pet {i}")
    assert client.post("/api/v1/pets", json=TOBY).status_code == 400


def test_book_with_my_pet(app, vet, target_day):  # noqa: F811
    client = login_client(app)
    pet = create(client)

    resp = book(client, vet, slot(app, target_day, 10), pet_id=pet["id"], pet_name=None, pet_type=None)
    assert resp.status_code == 201, resp.get_json()
    appt = resp.get_json()
    assert appt["pet_id"] == pet["id"] and appt["pet_name"] == "Toby" and appt["pet_type"] == "dog"

    history = client.get(f"/api/v1/pets/{pet['id']}/appointments").get_json()
    assert [a["id"] for a in history] == [appt["id"]]
    assert client.get(f"/api/v1/pets/{pet['id']}").get_json()["next_appointment"]["id"] == appt["id"]

    # A pet seen at the clinic is archived, not deleted
    assert client.delete(f"/api/v1/pets/{pet['id']}").status_code == 409


def test_cannot_book_with_someone_elses_or_archived_pet(app, vet, target_day):  # noqa: F811
    owner, other = login_client(app), login_client(app)
    pet = create(owner)
    resp = book(other, vet, slot(app, target_day, 11), pet_id=pet["id"], pet_name=None, pet_type=None)
    assert resp.status_code == 400

    owner.put(f"/api/v1/pets/{pet['id']}", json={"status": "deceased"})
    resp = book(owner, vet, slot(app, target_day, 11), pet_id=pet["id"], pet_name=None, pet_type=None)
    assert resp.status_code == 400


def test_booking_without_pet_still_needs_pet_data(app, vet, target_day):  # noqa: F811
    client = login_client(app)
    resp = book(client, vet, slot(app, target_day, 9), pet_name=None, pet_type=None)
    assert resp.status_code == 422
    assert {"pet_name", "pet_type"} <= set(resp.get_json()["details"])
    # Typing the data (no profile) keeps working
    assert book(client, vet, slot(app, target_day, 9)).status_code == 201
