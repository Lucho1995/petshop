"""Carrier accounts (shipping connections): catalog, encrypted credentials, tests."""
import json
from unittest import mock

from app.extensions import db
from app.shared.http import TokenCache
from app.shipping.models import CarrierAccount
from tests.test_appointments import login_client
from tests.test_http_lib import FakeResponse, FakeSession

ANDREANI = {"carrier": "andreani", "name": "Andreani PetShop", "environment": "sandbox",
            "config": {"username": "petshop", "password": "Sup3rS3cret!", "client_number": "CL-1",
                       "contract_home": "400006709"}}


def test_catalog_declares_fields_and_capabilities(app):
    admin = login_client(app, "admin")
    providers = {p["key"]: p for p in admin.get("/api/v1/admin/carriers/catalog").get_json()}
    assert {"andreani", "correo_argentino", "oca", "flat_rate", "store_pickup"} <= set(providers)
    fields = {f["key"]: f for f in providers["andreani"]["fields"]}
    assert fields["password"]["secret"] is True and fields["username"]["required"] is True
    assert "branches" in providers["andreani"]["capabilities"]
    assert providers["flat_rate"]["requires_account"] is False


def test_credentials_are_encrypted_masked_and_kept_when_blank(app):
    admin = login_client(app, "admin")
    resp = admin.post("/api/v1/admin/carriers/accounts", json=ANDREANI)
    assert resp.status_code == 201, resp.get_json()
    acc = resp.get_json()
    assert acc["secrets"] == {"password": "••••ret!"} and "Sup3rS3cret!" not in json.dumps(acc)
    assert acc["settings"]["username"] == "petshop"
    with app.app_context():
        blob = db.session.get(CarrierAccount, acc["id"]).credentials_encrypted
        assert b"Sup3rS3cret" not in blob

    # Blank secret on update = keep the stored one
    upd = admin.put(f"/api/v1/admin/carriers/accounts/{acc['id']}", json={"config": {"password": "", "client_number": "CL-2"}})
    assert upd.status_code == 200
    assert upd.get_json()["secrets"] == {"password": "••••ret!"} and upd.get_json()["settings"]["client_number"] == "CL-2"


def test_validation_and_permissions(app):
    admin = login_client(app, "admin")
    bad = {**ANDREANI, "config": {"username": "x"}}
    resp = admin.post("/api/v1/admin/carriers/accounts", json=bad)
    assert resp.status_code == 422 and {"password", "client_number"} <= set(resp.get_json()["details"])
    assert admin.post("/api/v1/admin/carriers/accounts", json={**ANDREANI, "carrier": "flat_rate"}).status_code == 422
    assert login_client(app).get("/api/v1/admin/carriers/accounts").status_code == 403


def test_connection_test_records_result(app):
    admin = login_client(app, "admin")
    acc = admin.post("/api/v1/admin/carriers/accounts", json=ANDREANI).get_json()
    ok = FakeSession({("GET", "/login"): FakeResponse(200, b"", {"x-authorization-token": "tok"})})
    with mock.patch("app.shared.http.client.requests.Session", return_value=ok):
        res = admin.post(f"/api/v1/admin/carriers/accounts/{acc['id']}/test").get_json()
    assert res["last_check_ok"] is True
    assert ok.calls[0]["headers"]["Authorization"].startswith("Basic ")

    TokenCache.drop(f"andreani:{acc['id']}")
    bad = FakeSession({("GET", "/login"): FakeResponse(401)})
    with mock.patch("app.shared.http.client.requests.Session", return_value=bad):
        res = admin.post(f"/api/v1/admin/carriers/accounts/{acc['id']}/test").get_json()
    assert res["last_check_ok"] is False and "rejected" in res["last_error"]
