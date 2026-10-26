import uuid
from datetime import date, time, timedelta
from unittest import mock

import pytest

from app.appointments.models import Veterinarian, VetSchedule
from app.extensions import db
from tests.test_appointments import book, login_client, slot, target_day, vet  # noqa: F401 (fixtures)
from tests.test_pets import create as create_pet, jpeg_with_gps, upload

TODAY = date.today()


@pytest.fixture(autouse=True)
def no_events():
    with mock.patch("app.appointments.services.emit"), mock.patch("app.auth.services.emit"):
        yield


def client_for(app, email, password):
    client = app.test_client()
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.get_json()
    client.environ_base["HTTP_X_CSRF_TOKEN"] = client.get_cookie("csrf_access_token", path="/").value
    return client


def give_access(app, admin, vet_id):
    email = f"vet-{uuid.uuid4().hex[:8]}@clinica.com"
    resp = admin.put(f"/api/v1/appointments/admin/veterinarians/{vet_id}/access",
                     json={"email": email, "password": "ClaveSegura123"})
    assert resp.status_code == 200, resp.get_json()
    assert resp.get_json()["access_email"] == email
    return client_for(app, email, "ClaveSegura123")


def another_vet(app, day):
    with app.app_context():
        v = Veterinarian(first_name="Otro", last_name="Vet", license_number=f"MV-{uuid.uuid4().hex[:8]}",
                         slot_minutes=60, is_active=True)
        v.schedules = [VetSchedule(weekday=day.weekday(), start_time=time(9), end_time=time(12))]
        db.session.add(v)
        db.session.commit()
        return v.id


@pytest.fixture
def setup(app, vet, target_day):  # noqa: F811
    admin = login_client(app, "admin")
    vet_client = give_access(app, admin, vet)
    owner = login_client(app)
    pet = create_pet(owner)
    appt = book(owner, vet, slot(app, target_day, 10), pet_id=pet["id"], pet_name=None, pet_type=None).get_json()
    return {"admin": admin, "vet": vet_client, "owner": owner, "pet": pet, "appt": appt, "vet_id": vet}


def test_vet_sees_agenda_and_patient(app, setup):
    vet_client, pet = setup["vet"], setup["pet"]
    assert vet_client.get("/api/v1/vet/me").get_json()["id"] == setup["vet_id"]

    items = vet_client.get("/api/v1/vet/agenda").get_json()["items"]
    assert [a["id"] for a in items] == [setup["appt"]["id"]]
    assert items[0]["pet"]["name"] == "Toby"

    data = vet_client.get(f"/api/v1/vet/patients/{pet['id']}").get_json()
    assert data["pet"]["name"] == "Toby" and data["owner"]["email"] and data["vaccinations"] == []
    assert [p["id"] for p in vet_client.get("/api/v1/vet/patients").get_json()] == [pet["id"]]


def test_vet_records_vaccines_and_owner_only_reads(app, setup):
    vet_client, owner, pet = setup["vet"], setup["owner"], setup["pet"]
    body = {"name": " Antirrábica ", "applied_on": TODAY.isoformat(),
            "next_due_on": (TODAY + timedelta(days=365)).isoformat(), "batch": "L-123",
            "appointment_id": setup["appt"]["id"]}
    resp = vet_client.post(f"/api/v1/vet/patients/{pet['id']}/vaccinations", json=body)
    assert resp.status_code == 201, resp.get_json()
    v = resp.get_json()
    assert v["name"] == "Antirrábica" and v["due_status"] == "ok" and v["vet_name"] == "Ana Vet"

    soon = vet_client.post(f"/api/v1/vet/patients/{pet['id']}/vaccinations", json={
        "kind": "deworming_internal", "name": "Antiparasitario", "applied_on": (TODAY - timedelta(days=80)).isoformat(),
        "next_due_on": (TODAY + timedelta(days=10)).isoformat()}).get_json()
    assert soon["due_status"] == "soon"

    # The owner sees them, read-only
    seen = owner.get(f"/api/v1/pets/{pet['id']}/vaccinations").get_json()
    assert {x["name"] for x in seen} == {"Antirrábica", "Antiparasitario"}
    assert owner.post(f"/api/v1/vet/patients/{pet['id']}/vaccinations", json=body).status_code == 403
    assert owner.put(f"/api/v1/vet/vaccinations/{v['id']}", json={"name": "x"}).status_code == 403

    # The vet who recorded it can correct or delete it
    assert vet_client.put(f"/api/v1/vet/vaccinations/{v['id']}", json={"batch": "L-999"}).get_json()["batch"] == "L-999"
    assert vet_client.delete(f"/api/v1/vet/vaccinations/{soon['id']}").status_code == 204


@pytest.mark.parametrize("payload", [
    {"name": "Séxtuple", "applied_on": (TODAY + timedelta(days=1)).isoformat()},
    {"name": "Séxtuple", "applied_on": TODAY.isoformat(), "next_due_on": TODAY.isoformat()},
    {"name": "", "applied_on": TODAY.isoformat()},
    {"name": "Séxtuple", "applied_on": TODAY.isoformat(), "kind": "magia"},
])
def test_vaccine_validation(app, setup, payload):
    resp = setup["vet"].post(f"/api/v1/vet/patients/{setup['pet']['id']}/vaccinations", json=payload)
    assert resp.status_code == 422


def test_vet_only_sees_own_patients_and_signs_records(app, setup, target_day):  # noqa: F811
    admin, owner, pet = setup["admin"], setup["owner"], setup["pet"]
    other_id = another_vet(app, target_day)
    other = give_access(app, admin, other_id)

    # Not their patient (yet): same 404 as a non-existent pet
    assert other.get(f"/api/v1/vet/patients/{pet['id']}").status_code == 404
    assert other.post(f"/api/v1/vet/patients/{pet['id']}/vaccinations",
                      json={"name": "X", "applied_on": TODAY.isoformat()}).status_code == 404
    assert other.get("/api/v1/vet/agenda").get_json()["items"] == []

    # After a booking with them, they see it, but can't edit the first vet's record
    v = setup["vet"].post(f"/api/v1/vet/patients/{pet['id']}/vaccinations",
                          json={"name": "Séxtuple", "applied_on": TODAY.isoformat()}).get_json()
    book(owner, other_id, slot(app, target_day, 11), pet_id=pet["id"], pet_name=None, pet_type=None)
    assert other.get(f"/api/v1/vet/patients/{pet['id']}").status_code == 200
    assert other.put(f"/api/v1/vet/vaccinations/{v['id']}", json={"batch": "x"}).status_code == 403
    assert other.delete(f"/api/v1/vet/vaccinations/{v['id']}").status_code == 403


def test_photo_visible_to_treating_vet_only(app, setup, target_day):  # noqa: F811
    owner, pet = setup["owner"], setup["pet"]
    url = upload(owner, pet["id"], jpeg_with_gps()).get_json()["photo_url"]
    assert setup["vet"].get(url).status_code == 200
    stranger = give_access(app, setup["admin"], another_vet(app, target_day))
    assert stranger.get(url).status_code == 404


def test_revoking_access_is_immediate(app, setup):
    vet_client = setup["vet"]
    resp = setup["admin"].delete(f"/api/v1/appointments/admin/veterinarians/{setup['vet_id']}/access")
    assert resp.status_code == 200 and resp.get_json()["access_email"] is None
    # Same (still valid) token, but the link is gone
    assert vet_client.get("/api/v1/vet/agenda").status_code == 403


def test_grant_access_rules(app, vet):  # noqa: F811
    admin = login_client(app, "admin")
    url = f"/api/v1/appointments/admin/veterinarians/{vet}/access"
    assert admin.put(url, json={"email": "nuevo@clinica.com"}).status_code == 400  # new user needs a password
    assert admin.put(url, json={"email": "nuevo@clinica.com", "password": "corta"}).status_code == 422
    assert login_client(app).put(url, json={"email": "a@b.com", "password": "ClaveSegura123"}).status_code == 403
    assert admin.put(url, json={"email": "nuevo@clinica.com", "password": "ClaveSegura123"}).status_code == 200
    assert admin.put(url, json={"email": "otro@clinica.com", "password": "ClaveSegura123"}).status_code == 409


def test_profile_from_typed_appointment(app, vet, target_day):  # noqa: F811
    admin = login_client(app, "admin")
    vet_client = give_access(app, admin, vet)
    owner = login_client(app)
    appt = book(owner, vet, slot(app, target_day, 9), pet_age_years=3).get_json()
    assert appt["pet_id"] is None

    resp = vet_client.post(f"/api/v1/vet/appointments/{appt['id']}/pet")
    assert resp.status_code == 201
    pet = resp.get_json()
    assert pet["name"] == "Firulais" and pet["birth_date_estimated"] is True
    # It now belongs to the client
    assert [p["id"] for p in owner.get("/api/v1/pets").get_json()] == [pet["id"]]
    assert vet_client.post(f"/api/v1/vet/appointments/{appt['id']}/pet").status_code == 400
