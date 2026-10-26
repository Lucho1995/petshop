"""Payment gateway accounts: independent from carrier accounts, encrypted, used to charge."""
import json
from types import SimpleNamespace
from unittest import mock

from app.checkout.models import PaymentMethod
from app.extensions import db
from app.payments.models import PaymentGatewayAccount
from tests.test_promotions import checkout_with, login_client, shop  # noqa: F401 (fixture)

STRIPE = {"gateway": "stripe", "name": "Stripe PetShop", "environment": "sandbox",
          "config": {"secret_key": "fake-stripe-secret-1234", "webhook_secret": "fake-webhook-secret-1234"}}


def test_catalog_and_encrypted_credentials(app):
    admin = login_client(app, "admin")
    catalog = {g["key"]: g for g in admin.get("/api/v1/admin/payment-gateways/catalog").get_json()}
    assert set(catalog) == {"stripe", "mercadopago"}
    assert {f["key"] for f in catalog["stripe"]["fields"] if f["secret"]} == {"secret_key", "webhook_secret"}

    resp = admin.post("/api/v1/admin/payment-gateways/accounts", json=STRIPE)
    assert resp.status_code == 201, resp.get_json()
    acc = resp.get_json()
    assert acc["gateway"] == "stripe" and "fake-stripe-secret" not in json.dumps(acc)
    assert acc["secrets"]["secret_key"].startswith("••••")
    with app.app_context():
        assert b"fake-stripe-secret" not in db.session.get(PaymentGatewayAccount, acc["id"]).credentials_encrypted

    assert admin.post("/api/v1/admin/payment-gateways/accounts", json={**STRIPE, "gateway": "andreani"}).status_code == 422
    assert login_client(app).get("/api/v1/admin/payment-gateways/accounts").status_code == 403


def test_carrier_and_gateway_accounts_are_independent(app):
    admin = login_client(app, "admin")
    acc = admin.post("/api/v1/admin/payment-gateways/accounts", json=STRIPE).get_json()
    assert acc["id"] not in {a["id"] for a in admin.get("/api/v1/admin/carriers/accounts").get_json()}
    # A carrier can't be created through the payments endpoint, nor a gateway through shipping
    assert admin.post("/api/v1/admin/carriers/accounts", json={**STRIPE, "carrier": "stripe"}).status_code == 422


def test_charge_uses_the_payment_method_account(app, shop):  # noqa: F811
    import stripe as stripe_lib

    from app.payments.gateways.stripe.gateway import StripeGateway

    admin = login_client(app, "admin")
    acc = admin.post("/api/v1/admin/payment-gateways/accounts", json=STRIPE).get_json()
    with app.app_context():
        pm = db.session.get(PaymentMethod, shop["pm"])
        pm.provider, pm.account_id = "stripe", acc["id"]
        db.session.commit()

    client = login_client(app)
    checkout_with(client, shop)
    order_id = client.post("/api/v1/checkout/complete").get_json()["order_id"]
    fake = mock.MagicMock()
    fake.checkout.Session.create.return_value = SimpleNamespace(id="cs_acc", url="https://stripe.test/pay")
    with mock.patch.object(StripeGateway, "_client", return_value=fake):
        resp = client.post("/api/v1/payments/", json={"order_id": order_id, "provider": "stripe", "return_url": "https://x/r"})
        used_key = stripe_lib.api_key
    assert resp.status_code == 201, resp.get_json()
    assert used_key == "fake-stripe-secret-1234"

    # In use: can't be deleted, only deactivated
    assert admin.delete(f"/api/v1/admin/payment-gateways/accounts/{acc['id']}").status_code == 409
    with app.app_context():
        pm = db.session.get(PaymentMethod, shop["pm"])
        pm.provider, pm.account_id = "manual", None
        db.session.commit()


def test_mercadopago_does_not_pretend_to_charge(app, shop):  # noqa: F811
    with app.app_context():
        db.session.get(PaymentMethod, shop["pm"]).provider = "mercadopago"
        db.session.commit()
    client = login_client(app)
    checkout_with(client, shop)
    order_id = client.post("/api/v1/checkout/complete").get_json()["order_id"]
    resp = client.post("/api/v1/payments/", json={"order_id": order_id, "provider": "mercadopago", "return_url": "https://x/r"})
    assert resp.status_code == 400 and "no está disponible" in resp.get_json()["error"]
    with app.app_context():
        db.session.get(PaymentMethod, shop["pm"]).provider = "manual"
        db.session.commit()
