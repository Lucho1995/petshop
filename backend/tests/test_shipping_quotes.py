"""Shipping quote engine: per-store methods, live quotes with fallback, signed selections."""
import uuid
from decimal import Decimal as D
from unittest import mock

import pytest
import requests

from app.checkout.models import ShippingMethod, StoreShippingMethod
from app.extensions import cache, db
from app.shared.http import TokenCache
from tests.test_carrier_accounts import ANDREANI
from tests.test_http_lib import FakeResponse, FakeSession
from tests.test_promotions import login_client


@pytest.fixture(autouse=True)
def no_events():
    # Never reach real carrier APIs from tests: unmocked calls get a 503
    offline = FakeSession({})
    offline.request = lambda *a, **kw: FakeResponse(503)
    with mock.patch("app.auth.services.emit"), mock.patch("app.events.dispatcher.emit"),             mock.patch("app.shared.http.client.requests.Session", return_value=offline):
        cache.clear()
        yield


def _store_with_product(name, postal="1425", province="Ciudad Autónoma de Buenos Aires", physical=False, price="1000"):
    from app.auth.models import Role, User
    from app.inventory.models import Inventory
    from app.products.models import Product, ProductVariant
    from app.sellers.models import Seller
    from app.stores.models import Store

    role = Role.query.filter_by(name="seller").first() or Role(name="seller")
    db.session.add(role)
    db.session.flush()
    owner = User(email=f"{uuid.uuid4().hex[:8]}@s.com", first_name="S", last_name="X", role_id=role.id)
    owner.set_password("Secure123!")
    db.session.add(owner)
    db.session.flush()
    seller = Seller(user_id=owner.id, business_name=name, tax_id=uuid.uuid4().hex[:11], is_approved=True)
    db.session.add(seller)
    db.session.flush()
    store = Store(seller_id=seller.id, name=name, slug=uuid.uuid4().hex[:8], postal_code=postal, province=province,
                  has_physical_store=physical, address="Av. Siempreviva 742" if physical else None)
    db.session.add(store)
    db.session.flush()
    product = Product(store_id=store.id, name=f"Producto {name}", slug=uuid.uuid4().hex[:8], base_price=D(price),
                      pet_type="dog", weight=2.0, length_cm=40, width_cm=30, height_cm=20)
    db.session.add(product)
    db.session.flush()
    variant = ProductVariant(product_id=product.id, sku=uuid.uuid4().hex[:10], name="U", price=D(price))
    db.session.add(variant)
    db.session.flush()
    db.session.add(Inventory(variant_id=variant.id, quantity=100))
    return store, variant


@pytest.fixture
def market(app):
    """Store A works with Andreani + estimated price + pickup; store B only with the estimated price."""
    admin = login_client(app, "admin")
    account = admin.post("/api/v1/admin/carriers/accounts", json=ANDREANI).get_json()
    with app.app_context():
        store_a, var_a = _store_with_product("Tienda A", physical=True)
        store_b, var_b = _store_with_product("Tienda B", postal="5000", province="Córdoba", price="500")
        flat = ShippingMethod(code=uuid.uuid4().hex[:8], name="Envío estimado", carrier="own", provider="flat_rate",
                              base_cost=D("1000"), estimated_days_min=2, estimated_days_max=4,
                              zones=[{"name": "Centro", "states": ["Córdoba"], "zip_prefixes": [], "extra_cost": 500}])
        andreani = ShippingMethod(code=uuid.uuid4().hex[:8], name="Andreani a domicilio", carrier="andreani",
                                  provider="andreani", account_id=account["id"], base_cost=D("3000"),
                                  markup_percent=D("10"), round_to=100, estimated_days_min=3, estimated_days_max=5)
        branch = ShippingMethod(code=uuid.uuid4().hex[:8], name="Andreani a sucursal", carrier="andreani",
                                provider="andreani", account_id=account["id"], delivery_type="branch", base_cost=D("2500"))
        pickup = ShippingMethod(code=uuid.uuid4().hex[:8], name="Retiro en tienda", carrier="own",
                                provider="store_pickup", delivery_type="store", base_cost=D("0"))
        db.session.add_all([flat, andreani, branch, pickup])
        db.session.flush()
        for m in (flat, andreani, branch, pickup):
            db.session.add(StoreShippingMethod(store_id=store_a.id, shipping_method_id=m.id))
        db.session.add(StoreShippingMethod(store_id=store_b.id, shipping_method_id=flat.id))
        db.session.commit()
        TokenCache.drop(f"andreani:{account['id']}")
        return {"a": store_a.id, "b": store_b.id, "var_a": var_a.id, "var_b": var_b.id,
                "flat": flat.id, "andreani": andreani.id, "branch": branch.id, "pickup": pickup.id}


def andreani_up(total="2550.00"):
    return FakeSession({
        ("GET", "/login"): FakeResponse(200, b"", {"x-authorization-token": "tok"}),
        ("GET", "/v1/tarifas"): FakeResponse(200, {"tarifaConIva": {"total": total}}),
        ("GET", "/v2/sucursales"): FakeResponse(200, [{"id": 77, "descripcion": "Palermo",
                                                       "direccion": {"calle": "Godoy Cruz", "numero": "1234",
                                                                     "localidad": "CABA", "codigoPostal": "1414"}}]),
    })


def quote(client, **body):
    return client.post("/api/v1/shipping/quote", json=body)


def options(resp, store_id):
    group = next(g for g in resp.get_json()["groups"] if g["key"] == store_id)
    return {o["name"]: o for o in group["options"]}


def test_each_store_offers_only_its_methods(app, market):
    session = andreani_up()
    with mock.patch("app.shared.http.client.requests.Session", return_value=session):
        resp = quote(app.test_client(), postal_code="1414", province="CABA",
                     items=[{"variant_id": market["var_a"]}, {"variant_id": market["var_b"]}])
    assert resp.status_code == 200, resp.get_json()
    a, b = options(resp, market["a"]), options(resp, market["b"])
    assert set(a) == {"Envío estimado", "Andreani a domicilio", "Andreani a sucursal", "Retiro en tienda"}
    assert set(b) == {"Envío estimado"}

    live = a["Andreani a domicilio"]
    assert live["estimated"] is False
    assert D(live["price"]) == D("2900")  # 2550 + 10% = 2805 -> rounded up to 2900
    assert a["Retiro en tienda"]["price"] == "0.00" and a["Retiro en tienda"]["pickup_address"]
    assert a["Andreani a sucursal"]["needs_branch"] is True
    # The quote request carried weight, volume and the destination postal code
    tarifas = next(c for c in session.calls if c["url"].endswith("/v1/tarifas"))
    assert tarifas["params"]["cpDestino"] == "1414" and tarifas["params"]["bultos[0][kilos]"] == 2.0


def test_zone_surcharge_and_free_shipping(app, market):
    resp = quote(app.test_client(), postal_code="5000", province="Córdoba", items=[{"variant_id": market["var_b"]}])
    assert options(resp, market["b"])["Envío estimado"]["price"] == "1500.00"  # 1000 + Córdoba zone
    with app.app_context():
        db.session.get(ShippingMethod, market["flat"]).free_shipping_threshold = D("1000")
        db.session.commit()
    resp = quote(app.test_client(), postal_code="5000", province="Córdoba", items=[{"variant_id": market["var_b"], "quantity": 2}])
    assert options(resp, market["b"])["Envío estimado"]["price"] == "0.00"


def test_carrier_down_falls_back_to_estimate(app, market):
    down = FakeSession({("GET", "/login"): requests.Timeout()})
    with mock.patch("app.shared.http.client.requests.Session", return_value=down):
        resp = quote(app.test_client(), postal_code="1414", province="CABA", items=[{"variant_id": market["var_a"]}])
    opt = options(resp, market["a"])["Andreani a domicilio"]
    assert opt["estimated"] is True and D(opt["price"]) == D("3000")


def test_store_without_configured_methods_gets_platform_methods(app, market):
    with app.app_context():
        StoreShippingMethod.query.filter_by(store_id=market["b"]).delete()
        db.session.commit()
    resp = quote(app.test_client(), postal_code="1414", items=[{"variant_id": market["var_b"]}])
    assert "Envío estimado" in options(resp, market["b"])


def test_warehouse_mode_ships_everything_together(app, market):
    app.config["SHIPPING_FULFILLMENT_MODE"] = "warehouse"
    try:
        resp = quote(app.test_client(), postal_code="1414", items=[{"variant_id": market["var_a"]}, {"variant_id": market["var_b"]}])
        groups = resp.get_json()["groups"]
        assert [g["key"] for g in groups] == ["warehouse"] and len(groups[0]["items"]) == 2
        assert "Retiro en tienda" not in {o["name"] for o in groups[0]["options"]}
    finally:
        app.config["SHIPPING_FULFILLMENT_MODE"] = "store"


def _checkout_ready(app, market):
    client = login_client(app)
    for v in (market["var_a"], market["var_b"]):
        client.post("/api/v1/carts/items", json={"variant_id": v, "quantity": 1})
    client.post("/api/v1/users/me/addresses", json={"street": "Calle", "number": "1", "city": "Córdoba",
                                                     "state": "Córdoba", "zip_code": "5000", "is_default": True})
    addr = client.get("/api/v1/users/me/addresses").get_json()[0]["id"]
    client.post("/api/v1/checkout/")
    from app.checkout.models import PaymentMethod

    with app.app_context():
        pm = PaymentMethod(code=uuid.uuid4().hex[:8], name="Transferencia", provider="manual")
        db.session.add(pm)
        db.session.commit()
        pm_id = pm.id
    assert client.put("/api/v1/checkout/", json={"shipping_address_id": addr, "payment_method_id": pm_id}).status_code == 200
    return client, addr


def test_checkout_with_one_selection_per_store(app, market):
    client, addr = _checkout_ready(app, market)
    with mock.patch("app.shared.http.client.requests.Session", return_value=andreani_up("1000")):
        q = quote(client, address_id=addr, use_cart=True)
    a, b = options(q, market["a"]), options(q, market["b"])

    # Only one store chosen: can't complete yet
    client.put("/api/v1/checkout/", json={"shipping_selections": [{"quote_token": a["Andreani a domicilio"]["token"]}]})
    assert client.post("/api/v1/checkout/complete").status_code == 422

    resp = client.put("/api/v1/checkout/", json={"shipping_selections": [{"quote_token": b["Envío estimado"]["token"]}]})
    body = resp.get_json()
    assert resp.status_code == 200 and len(body["shipping_selections"]) == 2
    assert D(body["shipping_cost"]) == D(a["Andreani a domicilio"]["price"]) + D("1500")

    done = client.post("/api/v1/checkout/complete")
    assert done.status_code == 201, done.get_json()
    order = client.get(f"/api/v1/orders/{done.get_json()['order_id']}").get_json()
    assert D(order["shipping_cost"]) == D(body["shipping_cost"])


def test_tampered_or_stale_quotes_are_rejected(app, market):
    client, addr = _checkout_ready(app, market)
    q = quote(client, address_id=addr, use_cart=True)
    token = options(q, market["b"])["Envío estimado"]["token"]
    bad = client.put("/api/v1/checkout/", json={"shipping_selections": [{"quote_token": token[:-4] + "AAAA"}]})
    assert bad.status_code == 422

    # Cart changes after quoting -> the quote no longer applies
    client.post("/api/v1/carts/items", json={"variant_id": market["var_b"], "quantity": 1})
    stale = client.put("/api/v1/checkout/", json={"shipping_selections": [{"quote_token": token}]})
    assert stale.status_code == 409


def test_branch_option_requires_a_branch(app, market):
    client, addr = _checkout_ready(app, market)
    with mock.patch("app.shared.http.client.requests.Session", return_value=andreani_up()):
        q = quote(client, address_id=addr, use_cart=True)
        opt = options(q, market["a"])["Andreani a sucursal"]
        branches = client.get("/api/v1/shipping/branches", query_string={"quote_token": opt["token"]}).get_json()
    assert branches[0]["name"] == "Palermo" and branches[0]["token"]
    no_branch = client.put("/api/v1/checkout/", json={"shipping_selections": [{"quote_token": opt["token"]}]})
    assert no_branch.status_code == 422
    ok = client.put("/api/v1/checkout/", json={"shipping_selections": [
        {"quote_token": opt["token"], "branch_token": branches[0]["token"]}]})
    assert ok.status_code == 200
    assert ok.get_json()["shipping_selections"][0]["branch"]["name"] == "Palermo"


def test_admin_configures_store_methods_and_validates_connections(app, market):
    admin = login_client(app, "admin")
    cfg = admin.get(f"/api/v1/admin/stores/{market['b']}/shipping").get_json()
    assert cfg["configured"] is True
    assert {m["name"] for m in cfg["methods"] if m["enabled"]} == {"Envío estimado"}
    andreani_acc = next(a["id"] for a in cfg["accounts"] if a["provider"] == "andreani")

    # Enable Andreani for store B with a connection; a mismatched connection is refused
    ok = admin.put(f"/api/v1/admin/stores/{market['b']}/shipping", json={"methods": [
        {"shipping_method_id": market["flat"]}, {"shipping_method_id": market["andreani"], "account_id": andreani_acc}]})
    assert ok.status_code == 200
    assert {m["name"] for m in ok.get_json()["methods"] if m["enabled"]} == {"Envío estimado", "Andreani a domicilio"}
    bad = admin.put(f"/api/v1/admin/stores/{market['b']}/shipping", json={"methods": [
        {"shipping_method_id": market["flat"], "account_id": andreani_acc}]})
    assert bad.status_code == 422

    # Method rules: delivery type must be supported by the provider
    resp = admin.put(f"/api/v1/admin/shipping-methods/{market['pickup']}", json={"delivery_type": "home"})
    assert resp.status_code == 422
    resp = admin.post("/api/v1/admin/shipping-methods", json={"code": uuid.uuid4().hex[:8], "name": "Correo",
                                                               "provider": "correo_argentino", "base_cost": 2000})
    assert resp.status_code == 201 and resp.get_json()["provider_label"] == "Correo Argentino"
    assert login_client(app).get(f"/api/v1/admin/stores/{market['b']}/shipping").status_code == 403


def test_zones_only_methods_and_branch_options_without_connection(app, market):
    with app.app_context():
        flat = db.session.get(ShippingMethod, market["flat"])
        flat.zones_only = True  # only "Centro" (Córdoba)
        branch = db.session.get(ShippingMethod, market["branch"])
        branch.account_id = None
        db.session.commit()
    to_cordoba = quote(app.test_client(), postal_code="5000", province="Córdoba", items=[{"variant_id": market["var_a"]}])
    to_chubut = quote(app.test_client(), postal_code="9100", province="Chubut", items=[{"variant_id": market["var_a"]}])
    assert "Envío estimado" in options(to_cordoba, market["a"])
    assert "Envío estimado" not in options(to_chubut, market["a"])
    # A branch option without a connection can't list branches: not offered
    assert "Andreani a sucursal" not in options(to_cordoba, market["a"])
