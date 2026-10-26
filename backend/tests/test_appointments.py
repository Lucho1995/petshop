import uuid
from datetime import datetime, time, timedelta, timezone
from unittest import mock
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.appointments.models import Appointment, Veterinarian, VetSchedule

PET = {"pet_name": "Firulais", "pet_type": "dog", "owner_phone": "11 5555-1234"}


@pytest.fixture(autouse=True)
def no_events():
    # Events go to Celery/Redis; tests only care about the booking logic
    with mock.patch("app.appointments.services.emit") as emit:
        yield emit


@pytest.fixture
def target_day(app):
    """A day 3 days ahead (clinic time), comfortably past the minimum lead time."""
    tz = ZoneInfo(app.config["CLINIC_TIMEZONE"])
    return (datetime.now(timezone.utc).astimezone(tz) + timedelta(days=3)).date()


@pytest.fixture
def vet(app, target_day):
    """A vet attending 09:00-12:00 on the target weekday -> 3 one-hour slots."""
    with app.app_context():
        v = Veterinarian(
            first_name="Ana", last_name="Vet", license_number=f"MV-{uuid.uuid4().hex[:8]}",
            slot_minutes=60, is_active=True,
        )
        v.schedules = [VetSchedule(weekday=target_day.weekday(), start_time=time(9), end_time=time(12))]
        db.session.add(v)
        db.session.commit()
        return v.id


def slot(app, day, hour, minute=0):
    tz = ZoneInfo(app.config["CLINIC_TIMEZONE"])
    return datetime.combine(day, time(hour, minute), tzinfo=tz).isoformat()


def login_client(app, role="customer"):
    """A test client with a fresh logged-in user (cookie session)."""
    client = app.test_client()
    email = f"{uuid.uuid4().hex[:10]}@example.com"
    client.post("/api/v1/auth/register", json={
        "email": email, "password": "Secure123!", "first_name": "Test", "last_name": "User",
    })
    if role != "customer":
        from app.auth.models import Role, User

        with app.app_context():
            r = Role.query.filter_by(name=role).first() or Role(name=role)
            db.session.add(r)
            db.session.flush()
            User.query.filter_by(email=email).first().role_id = r.id
            db.session.commit()
        client.post("/api/v1/auth/login", json={"email": email, "password": "Secure123!"})
    csrf = client.get_cookie("csrf_access_token", path="/").value
    client.environ_base["HTTP_X_CSRF_TOKEN"] = csrf
    return client


def book(client, vet_id, start, **overrides):
    payload = {
        "vet_id": vet_id, "start_at": start, "owner_name": "Test User",
        "owner_email": "owner@example.com", **PET, **overrides,
    }
    return client.post("/api/v1/appointments", json=payload)


def free_starts(client, vet_id, day):
    resp = client.get(f"/api/v1/appointments/veterinarians/{vet_id}/availability?from={day}&to={day}")
    assert resp.status_code == 200
    return [s["start"] for s in resp.get_json()["days"][0]["slots"]]


def test_availability_requires_login(app, vet, target_day):
    resp = app.test_client().get(
        f"/api/v1/appointments/veterinarians/{vet}/availability?from={target_day}&to={target_day}"
    )
    assert resp.status_code == 401


def test_availability_lists_hourly_slots(app, vet, target_day):
    starts = free_starts(login_client(app), vet, target_day)
    assert len(starts) == 3
    assert datetime.fromisoformat(starts[0]) == datetime.fromisoformat(slot(app, target_day, 9))


def test_booking_requires_login(app, vet, target_day):
    resp = book(app.test_client(), vet, slot(app, target_day, 9))
    assert resp.status_code == 401


def test_book_blocks_the_slot(app, vet, target_day, no_events):
    client = login_client(app)
    resp = book(client, vet, slot(app, target_day, 10))
    assert resp.status_code == 201, resp.get_json()
    data = resp.get_json()
    assert data["code"].startswith("T-")
    assert data["status"] == "confirmed"
    assert data["pet_name"] == "Firulais" and data["pet_type"] == "dog"
    no_events.assert_called_once()

    assert len(free_starts(client, vet, target_day)) == 2
    other = login_client(app)
    resp = book(other, vet, slot(app, target_day, 10))
    assert resp.status_code == 409


def test_only_offered_slots_can_be_booked(app, vet, target_day):
    client = login_client(app)
    assert book(client, vet, slot(app, target_day, 9, 30)).status_code == 409  # misaligned
    assert book(client, vet, slot(app, target_day, 15)).status_code == 409  # outside schedule


def test_invalid_input_rejected(app, vet, target_day):
    client = login_client(app)
    assert book(client, vet, slot(app, target_day, 9), pet_type="dragon").status_code == 422
    assert book(client, vet, slot(app, target_day, 9), owner_phone="<script>").status_code == 422
    naive = datetime.combine(target_day, time(9)).isoformat()  # no timezone
    assert book(client, vet, naive).status_code == 422


def test_cancel_frees_the_slot_and_is_owner_only(app, vet, target_day):
    owner = login_client(app)
    appt = book(owner, vet, slot(app, target_day, 11)).get_json()

    stranger = login_client(app)
    assert stranger.get(f"/api/v1/appointments/{appt['id']}").status_code == 404
    assert stranger.post(f"/api/v1/appointments/{appt['id']}/cancel", json={}).status_code == 404

    resp = owner.post(f"/api/v1/appointments/{appt['id']}/cancel", json={"reason": "Viaje"})
    assert resp.status_code == 200
    assert resp.get_json()["status"] == "cancelled"
    assert len(free_starts(owner, vet, target_day)) == 3
    assert book(stranger, vet, slot(app, target_day, 11)).status_code == 201


def test_cancellation_window_enforced(app, vet, target_day):
    client = login_client(app)
    appt = book(client, vet, slot(app, target_day, 9)).get_json()
    old = app.config["APPOINTMENT_CANCEL_MIN_HOURS"]
    app.config["APPOINTMENT_CANCEL_MIN_HOURS"] = 24 * 30
    try:
        resp = client.post(f"/api/v1/appointments/{appt['id']}/cancel", json={})
        assert resp.status_code == 400
    finally:
        app.config["APPOINTMENT_CANCEL_MIN_HOURS"] = old


def test_reschedule_moves_the_booking(app, vet, target_day):
    client = login_client(app)
    appt = book(client, vet, slot(app, target_day, 9)).get_json()
    resp = client.post(
        f"/api/v1/appointments/{appt['id']}/reschedule", json={"start_at": slot(app, target_day, 11)}
    )
    assert resp.status_code == 200, resp.get_json()
    assert resp.get_json()["code"] == appt["code"]
    starts = [datetime.fromisoformat(s) for s in free_starts(client, vet, target_day)]
    assert datetime.fromisoformat(slot(app, target_day, 9)) in starts
    assert datetime.fromisoformat(slot(app, target_day, 11)) not in starts


def test_max_active_appointments_per_user(app, vet, target_day):
    client = login_client(app)
    old = app.config["APPOINTMENT_MAX_ACTIVE_PER_USER"]
    app.config["APPOINTMENT_MAX_ACTIVE_PER_USER"] = 1
    try:
        assert book(client, vet, slot(app, target_day, 9)).status_code == 201
        assert book(client, vet, slot(app, target_day, 10)).status_code == 400
    finally:
        app.config["APPOINTMENT_MAX_ACTIVE_PER_USER"] = old


def test_time_off_hides_slots(app, vet, target_day):
    admin = login_client(app, role="admin")
    resp = admin.post(f"/api/v1/appointments/admin/veterinarians/{vet}/time-off", json={
        "start_at": slot(app, target_day, 0), "end_at": slot(app, target_day, 23), "reason": "Congreso",
    })
    assert resp.status_code == 201, resp.get_json()
    assert free_starts(admin, vet, target_day) == []


def test_admin_endpoints_need_admin(app, vet):
    client = login_client(app)
    assert client.get("/api/v1/appointments/admin/appointments").status_code == 403
    assert client.post("/api/v1/appointments/admin/veterinarians", json={}).status_code == 403


def test_admin_cannot_close_future_appointment(app, vet, target_day):
    owner = login_client(app)
    appt = book(owner, vet, slot(app, target_day, 9)).get_json()
    admin = login_client(app, role="admin")
    resp = admin.put(f"/api/v1/appointments/admin/appointments/{appt['id']}", json={"status": "completed"})
    assert resp.status_code == 400
    listed = admin.get("/api/v1/appointments/admin/appointments").get_json()["items"]
    assert any(a["id"] == appt["id"] and "admin_notes" in a for a in listed)


def test_database_blocks_double_booking(app, vet, target_day):
    """Even bypassing the service, the partial unique index rejects a duplicate slot."""
    start = datetime.fromisoformat(slot(app, target_day, 9)).astimezone(timezone.utc)
    client = login_client(app)
    assert book(client, vet, slot(app, target_day, 9)).status_code == 201
    with app.app_context():
        user_id = Appointment.query.filter_by(vet_id=vet).first().user_id
        db.session.add(Appointment(
            code="T-DUPE01", vet_id=vet, user_id=user_id, start_at=start,
            end_at=start + timedelta(hours=1), owner_name="x", owner_phone="123456",
            owner_email="x@x.com", pet_name="x", pet_type="cat",
        ))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()


# --- Admin CRUD of veterinarians ---

VET = {"first_name": "Laura", "last_name": "Paz", "specialty": "Cardiología", "slot_minutes": 60}


def new_license():
    return f"MV-{uuid.uuid4().hex[:8]}"


def test_admin_vet_crud(app):
    admin = login_client(app, role="admin")
    base = "/api/v1/appointments/admin/veterinarians"

    created = admin.post(base, json={**VET, "license_number": new_license()})
    assert created.status_code == 201, created.get_json()
    vet = created.get_json()
    assert vet["is_active"] is True and vet["total_appointments"] == 0

    assert any(v["id"] == vet["id"] for v in admin.get(base).get_json())
    assert admin.get(f"{base}/{vet['id']}").get_json()["full_name"] == "Laura Paz"

    updated = admin.put(f"{base}/{vet['id']}", json={"specialty": "Cirugía", "slot_minutes": 45})
    assert updated.status_code == 200
    assert updated.get_json()["specialty"] == "Cirugía" and updated.get_json()["slot_minutes"] == 45

    off = admin.put(f"{base}/{vet['id']}/active", json={"is_active": False})
    assert off.get_json()["is_active"] is False
    # Inactive vets disappear from the public listing
    public = app.test_client().get("/api/v1/appointments/veterinarians").get_json()
    assert all(v["id"] != vet["id"] for v in public)

    assert admin.delete(f"{base}/{vet['id']}").status_code == 200
    assert admin.get(f"{base}/{vet['id']}").status_code == 404


def test_admin_vet_validation(app):
    admin = login_client(app, role="admin")
    base = "/api/v1/appointments/admin/veterinarians"
    lic = new_license()
    assert admin.post(base, json={**VET, "license_number": lic}).status_code == 201
    assert admin.post(base, json={**VET, "license_number": lic}).status_code == 409  # duplicate
    assert admin.post(base, json={**VET, "license_number": new_license(), "photo_url": "javascript:alert(1)"}).status_code == 422
    assert admin.post(base, json={**VET, "license_number": new_license(), "slot_minutes": 5}).status_code == 422
    assert admin.post(base, json={"first_name": "Sin datos"}).status_code == 422


def test_vet_with_history_cannot_be_deleted_or_deactivated(app, vet, target_day):
    owner = login_client(app)
    assert book(owner, vet, slot(app, target_day, 9)).status_code == 201
    admin = login_client(app, role="admin")
    base = "/api/v1/appointments/admin/veterinarians"

    stats = admin.get(f"{base}/{vet}").get_json()
    assert stats["upcoming_appointments"] == 1 and stats["total_appointments"] == 1
    assert admin.put(f"{base}/{vet}/active", json={"is_active": False}).status_code == 409
    assert admin.delete(f"{base}/{vet}").status_code == 409


def test_customer_cannot_manage_vets(app, vet):
    client = login_client(app)
    base = "/api/v1/appointments/admin/veterinarians"
    assert client.delete(f"{base}/{vet}").status_code == 403
    assert client.put(f"{base}/{vet}", json={"specialty": "x"}).status_code == 403


def test_admin_dashboard_stats(app):
    admin = login_client(app, role="admin")
    data = admin.get("/api/v1/admin/dashboard").get_json()
    assert len(data["sales_by_day"]) == 14
    assert {"date", "orders", "revenue"} <= set(data["sales_by_day"][0])
    assert isinstance(data["appointments_today"], int) and isinstance(data["appointments_upcoming"], int)


def test_admin_list_filters(app):
    admin = login_client(app, role="admin")
    target = login_client(app)  # creates a customer
    email = target.get("/api/v1/users/me").get_json()["email"]
    found = admin.get(f"/api/v1/admin/users?search={email[:8]}").get_json()["items"]
    assert [u["email"] for u in found] == [email]
    assert admin.get("/api/v1/admin/users?status=inactive").get_json()["items"] == []
    assert admin.get("/api/v1/admin/orders?status=bogus").status_code == 400
    assert admin.get("/api/v1/admin/products?status=featured").status_code == 200
    assert admin.get("/api/v1/admin/stores?search=x").status_code == 200
    assert admin.get("/api/v1/admin/sellers?status=pending").status_code == 200
