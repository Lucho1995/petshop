"""Payment webhooks: exact amounts, idempotency, stock release."""
import uuid
from decimal import Decimal as D
from types import SimpleNamespace
from unittest import mock

import pytest

from app.extensions import db
from app.inventory.models import Inventory
from app.orders.models import Order
from app.payments.models import Payment
from app.payments.gateways.base import PaymentGateway, PaymentResult
from app.payments.gateways.registry import _gateways, register_gateway
from app.payments.services import PaymentService
from tests.test_promotions import checkout_with, login_client, shop  # noqa: F401 (fixtures)


class FakeProvider(PaymentGateway):
    key = "fake"
    label = "Fake"

    """Webhook payload is already the normalized result (as a dict)."""

    def create_payment(self, *a, **kw):
        return PaymentResult(success=True, external_id="sess_fake", redirect_url="https://pay.example")

    def verify_payment(self, external_id):
        return PaymentResult(success=True, external_id=external_id)

    def refund_payment(self, external_id, amount=None):
        raise NotImplementedError

    def handle_webhook(self, payload, headers):
        return PaymentResult(success=True, **payload)


@pytest.fixture(autouse=True)
def fake_provider():
    register_gateway(FakeProvider)
    with mock.patch("app.auth.services.emit"), mock.patch("app.events.dispatcher.emit"):
        yield
    _gateways.pop("fake", None)


@pytest.fixture
def order(app, shop):  # noqa: F811
    """A completed checkout (2 units) with a pending payment 'sess_1'."""
    client = login_client(app)
    assert checkout_with(client, shop, qty=2).status_code == 200
    done = client.post("/api/v1/checkout/complete")
    assert done.status_code == 201, done.get_json()
    order_id = done.get_json()["order_id"]
    with app.app_context():
        o = db.session.get(Order, order_id)
        ext = f"sess_{uuid.uuid4().hex[:10]}"
        db.session.add(Payment(order_id=o.id, provider="fake", external_id=ext, amount=o.total, currency="ARS"))
        db.session.commit()
        return SimpleNamespace(id=o.id, total=D(str(o.total)), variant=shop["variant"], ext=ext)


def webhook(app, **payload):
    payload.setdefault("event_id", uuid.uuid4().hex)
    payload["event_id"] = f"{payload['event_id']}-{payload['external_id']}"
    with app.app_context():
        return PaymentService.handle_webhook("fake", payload, {})


def state(app, order_id):
    with app.app_context():
        o = db.session.get(Order, order_id)
        inv = Inventory.query.filter_by(variant_id=o.items[0].variant_id).first()
        return o.status, o.payment.status, inv.reserved


def test_completed_with_exact_amount_confirms_once(app, order):
    ev = dict(external_id=order.ext, status="completed", amount=order.total, currency="ARS", event_id="evt_1")
    assert webhook(app, **ev) == "applied"
    assert state(app, order.id)[:2] == ("confirmed", "completed")
    assert webhook(app, **ev) == "duplicate"


def test_wrong_amount_is_not_confirmed(app, order):
    out = webhook(app, external_id=order.ext, status="completed", amount=order.total - D("1"), currency="ARS", event_id="e")
    assert out == "amount_mismatch"
    assert state(app, order.id)[:2] == ("pending", "processing")
    out = webhook(app, external_id=order.ext, status="completed", amount=order.total, currency="USD", event_id="e2")
    assert out == "amount_mismatch"


def test_failed_payment_cancels_and_releases_stock(app, order):
    reserved_before = state(app, order.id)[2]
    assert webhook(app, external_id=order.ext, status="failed", event_id="evt_f") == "applied"
    status, pay_status, reserved = state(app, order.id)
    assert (status, pay_status) == ("cancelled", "failed")
    assert reserved == reserved_before - 2


def test_late_failure_cannot_undo_a_completed_payment(app, order):
    webhook(app, external_id=order.ext, status="completed", amount=order.total, currency="ARS", event_id="ok")
    assert webhook(app, external_id=order.ext, status="failed", event_id="late") == "ignored"
    assert state(app, order.id)[:2] == ("confirmed", "completed")


def test_unknown_webhook_provider_is_404(app):
    assert app.test_client().post("/api/v1/payments/webhooks/nope", data=b"{}").status_code == 404


def test_stripe_charges_exactly_the_order_total(app, order):
    from app.payments.gateways.stripe.gateway import StripeGateway as StripeProvider

    with app.app_context():
        provider = StripeProvider()
        fake_stripe = mock.MagicMock()
        fake_stripe.checkout.Session.create.return_value = SimpleNamespace(id="cs_1", url="https://stripe.test")
        with mock.patch.object(StripeProvider, "_client", return_value=fake_stripe):
            res = provider.create_payment(amount=float(order.total), currency="ARS", order_id=order.id,
                                          description="x", customer_email="a@b.com", return_url="https://x/r")
        assert res.success
        items = fake_stripe.checkout.Session.create.call_args.kwargs["line_items"]
        assert len(items) == 1 and items[0]["quantity"] == 1
        assert items[0]["price_data"]["unit_amount"] == int(order.total * 100)


def test_provider_comes_from_the_order_not_the_client(app, shop):  # noqa: F811
    from app.checkout.models import PaymentMethod

    client = login_client(app)
    checkout_with(client, shop)
    with app.app_context():
        db.session.get(PaymentMethod, shop["pm"]).provider = "fake"
        db.session.commit()
    order_id = client.post("/api/v1/checkout/complete").get_json()["order_id"]
    with mock.patch.object(FakeProvider, "create_payment", wraps=FakeProvider().create_payment) as created:
        resp = client.post("/api/v1/payments/", json={"order_id": order_id, "provider": "stripe",
                                                      "return_url": "https://x/r"})
    assert resp.status_code == 201, resp.get_json()
    assert created.called  # charged through the order's provider, not the one sent
    with app.app_context():
        assert db.session.get(Order, order_id).payment.provider == "fake"
        db.session.get(PaymentMethod, shop["pm"]).provider = "manual"
        db.session.commit()
