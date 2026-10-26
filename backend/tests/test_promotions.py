import uuid
from types import SimpleNamespace
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from unittest import mock

import pytest

from app.extensions import db
from app.promotions.engine import Line, check, evaluate
from app.promotions.models import Coupon, Promotion, PromotionRedemption

D = Decimal


def promo(**kw):
    """Plain stand-in: the engine only reads attributes (no DB/mapper needed)."""
    base = dict(
        id=uuid.uuid4().hex, name="Promo", discount_type="percentage", discount_value=D("10"),
        applies_to="all", target_ids=[], min_purchase=D("0"), min_quantity=0, max_discount=None,
        stackable=False, priority=0, same_product_only=False, tiers=[], buy_quantity=None,
        pay_quantity=None, store_id=None,
    )
    base.update(kw)
    return SimpleNamespace(**base)


def line(pid="p1", price="100", qty=1, store="s1", pet="dog", cats=("c1",)) -> Line:
    return Line(pid, store, pet, frozenset(cats), D(price), qty)


# --- Engine: discount math per kind ---

def test_percentage_and_cap():
    assert check(promo(discount_value=D("15")), [line(price="200", qty=2)], D(0))[0] == D("60.00")
    capped = promo(discount_value=D("50"), max_discount=D("30"))
    assert check(capped, [line(price="200")], D(0))[0] == D("30.00")


def test_fixed_never_exceeds_base():
    assert check(promo(discount_type="fixed", discount_value=D("500")), [line(price="120")], D(0))[0] == D("120.00")


def test_free_shipping_targets_shipping():
    amount, target, _ = check(promo(discount_type="free_shipping"), [line()], D("2500"))
    assert (amount, target) == (D("2500.00"), "shipping")


@pytest.mark.parametrize("x,y,units,expected", [
    (3, 2, [100, 100, 100], "100.00"),           # 3x2
    (2, 1, [300, 100], "100.00"),                # 2x1: the cheaper is free
    (3, 2, [500, 400, 300, 200, 100, 50], "350.00"),  # two groups: 300 + 50 free
    (3, 2, [100, 100], "0"),                     # not enough units
    (4, 3, [80, 80, 80, 80], "80.00"),           # 4x3
])
def test_buy_x_pay_y(x, y, units, expected):
    lines = [line(pid=f"p{i}", price=str(u)) for i, u in enumerate(units)]
    amount, _, _ = check(promo(discount_type="buy_x_pay_y", buy_quantity=x, pay_quantity=y), lines, D(0))
    assert amount == D(expected)


def test_buy_x_pay_y_same_product_only():
    lines = [line(pid="a", price="100", qty=2), line(pid="b", price="100", qty=1)]
    mixed = promo(discount_type="buy_x_pay_y", buy_quantity=3, pay_quantity=2)
    per_product = promo(discount_type="buy_x_pay_y", buy_quantity=3, pay_quantity=2, same_product_only=True)
    assert check(mixed, lines, D(0))[0] == D("100.00")
    assert check(per_product, lines, D(0))[0] == D(0)


def test_nth_unit_second_at_half():
    p = promo(discount_type="nth_unit", buy_quantity=2, discount_value=D("50"), same_product_only=True)
    assert check(p, [line(price="1000", qty=2)], D(0))[0] == D("500.00")
    assert check(p, [line(price="1000", qty=3)], D(0))[0] == D("500.00")  # only one pair
    assert check(p, [line(price="1000", qty=4)], D(0))[0] == D("1000.00")


def test_volume_tiers_pick_highest_reached():
    p = promo(discount_type="volume", tiers=[{"min_quantity": 3, "percent": 10}, {"min_quantity": 6, "percent": 20}])
    assert check(p, [line(price="100", qty=2)], D(0))[0] == D(0)
    assert check(p, [line(price="100", qty=4)], D(0))[0] == D("40.00")
    assert check(p, [line(price="100", qty=6)], D(0))[0] == D("120.00")


def test_scope_and_minimums():
    lines = [line(pid="food", price="1000", cats=("alimentos",)), line(pid="toy", price="500", cats=("juguetes",))]
    by_cat = promo(applies_to="categories", target_ids=["alimentos"], discount_value=D("10"))
    assert check(by_cat, lines, D(0))[0] == D("100.00")
    by_pet = promo(applies_to="pet_types", target_ids=["cat"])
    assert check(by_pet, lines, D(0))[2] == "not_applicable"
    assert check(promo(min_purchase=D("5000")), lines, D(0))[2] == "min_purchase"
    assert check(promo(min_quantity=3), lines, D(0))[2] == "min_quantity"


def test_selection_best_deal_and_stacking():
    lines = [line(price="1000", qty=3)]
    a = promo(name="10%", discount_value=D("10"), stackable=True)              # 300
    b = promo(name="5%", discount_value=D("5"), stackable=True)                # 150
    c = promo(name="3x2", discount_type="buy_x_pay_y", buy_quantity=3, pay_quantity=2)  # 1000, exclusive
    ship = promo(name="envio", discount_type="free_shipping")
    ev = evaluate([(a, None), (b, None), (c, None), (ship, None)], lines, D("800"))
    assert [r.promotion.name for r in ev.applied] == ["3x2", "envio"]
    assert ev.items_discount == D("1000.00") and ev.shipping_discount == D("800.00")

    ev = evaluate([(a, None), (b, None)], lines, D(0))
    assert ev.items_discount == D("450.00")  # stackable ones add up


def test_discount_never_exceeds_subtotal():
    lines = [line(price="100")]
    ev = evaluate([(promo(discount_type="fixed", discount_value=D("80"), stackable=True), None),
                   (promo(discount_type="fixed", discount_value=D("80"), stackable=True), None)], lines, D(0))
    assert ev.items_discount == D("100.00")


# --- Integration: checkout, wallet, limits, admin ---

@pytest.fixture(autouse=True)
def no_events():
    with mock.patch("app.auth.services.emit"):
        yield


def login_client(app, role="customer"):
    from tests.test_appointments import login_client as _login

    return _login(app, role)


@pytest.fixture
def shop(app):
    """A store with one product (2 categories), shipping & payment methods."""
    from app.auth.models import Role, User
    from app.checkout.models import PaymentMethod, ShippingMethod
    from app.inventory.models import Inventory
    from app.products.models import Category, Product, ProductVariant
    from app.sellers.models import Seller
    from app.stores.models import Store

    with app.app_context():
        role = Role.query.filter_by(name="seller").first() or Role(name="seller")
        db.session.add(role)
        db.session.flush()
        owner = User(email=f"{uuid.uuid4().hex[:8]}@s.com", first_name="S", last_name="X", role_id=role.id)
        owner.set_password("Secure123!")
        db.session.add(owner)
        db.session.flush()
        seller = Seller(user_id=owner.id, business_name="Pets SA", tax_id=uuid.uuid4().hex[:11], is_approved=True)
        db.session.add(seller)
        db.session.flush()
        store = Store(seller_id=seller.id, name="Tienda", slug=uuid.uuid4().hex[:8])
        db.session.add(store)
        db.session.flush()
        cat = Category(name="Alimentos", slug=uuid.uuid4().hex[:8])
        db.session.add(cat)
        product = Product(store_id=store.id, name="Balanceado", slug=uuid.uuid4().hex[:8], base_price=D("1000"), pet_type="dog")
        product.categories = [cat]
        db.session.add(product)
        db.session.flush()
        variant = ProductVariant(product_id=product.id, sku=uuid.uuid4().hex[:10], name="3kg", price=D("1000"))
        db.session.add(variant)
        db.session.flush()
        db.session.add(Inventory(variant_id=variant.id, quantity=100))
        sm = ShippingMethod(code=uuid.uuid4().hex[:8], name="Estándar", carrier="own", base_cost=D("500"),
                            estimated_days_min=1, estimated_days_max=3)
        pm = PaymentMethod(code=uuid.uuid4().hex[:8], name="Transferencia", provider="manual")
        db.session.add_all([sm, pm])
        db.session.commit()
        return {"variant": variant.id, "category": cat.id, "product": product.id, "sm": sm.id, "pm": pm.id}


def make_promo(app, **kw) -> str:
    now = datetime.now(timezone.utc)
    data = dict(name="Promo test", discount_type="percentage", discount_value=D("10"),
                start_date=now - timedelta(days=1), end_date=now + timedelta(days=10), is_active=True,
                applies_to="all", target_ids=[], tiers=[])
    data.update(kw)
    with app.app_context():
        p = Promotion(**data)
        db.session.add(p)
        db.session.commit()
        return p.id


def make_coupon(app, promotion_id, code, **kw):
    with app.app_context():
        c = Coupon(code=code, promotion_id=promotion_id, **kw)
        db.session.add(c)
        db.session.commit()
        return c.id


def checkout_with(client, shop, qty=1, coupon=None):
    client.post("/api/v1/carts/items", json={"variant_id": shop["variant"], "quantity": qty})
    client.post("/api/v1/users/me/addresses", json={
        "street": "Calle", "number": "1", "city": "CABA", "state": "BA", "zip_code": "1000", "is_default": True})
    addr = client.get("/api/v1/users/me/addresses").get_json()[0]["id"]
    client.post("/api/v1/checkout/")
    body = {"shipping_address_id": addr, "shipping_method_id": shop["sm"], "payment_method_id": shop["pm"]}
    if coupon:
        body["coupon_code"] = coupon
    return client.put("/api/v1/checkout/", json=body)


def test_coupon_applies_and_is_counted(app, shop):
    pid = make_promo(app, name="Bienvenida 20%", discount_value=D("20"), requires_coupon=True)
    make_coupon(app, pid, "BIEN20", per_user_limit=1, is_public=True)
    client = login_client(app)

    resp = checkout_with(client, shop, qty=2, coupon="bien20")
    assert resp.status_code == 200, resp.get_json()
    data = resp.get_json()
    assert D(data["discount_amount"]) == D("400.00")           # 20% of 2000
    assert D(data["tax_amount"]) == D("336.00")                # IVA on 1600
    assert data["applied_promotions"][0]["coupon_code"] == "BIEN20"

    done = client.post("/api/v1/checkout/complete")
    assert done.status_code == 201, done.get_json()
    order = client.get(f"/api/v1/orders/{done.get_json()['order_id']}").get_json()
    assert D(order["discount_amount"]) == D("400.00") and order["applied_promotions"]

    with app.app_context():
        assert Coupon.query.filter_by(code="BIEN20").first().times_used == 1
        assert PromotionRedemption.query.filter_by(promotion_id=pid).count() == 1

    # Per-user limit: the same customer can't use it again
    resp = checkout_with(client, shop, coupon="BIEN20")
    assert resp.status_code == 400 and resp.get_json()["details"]["reason"] == "already_used"
    wallet = client.get("/api/v1/promotions/wallet").get_json()
    assert next(c for c in wallet["coupons"] if c["code"] == "BIEN20")["status"] == "used"


@pytest.mark.parametrize("setup,reason", [
    (lambda app: None, "not_found"),
    (lambda app: make_coupon(app, make_promo(app, requires_coupon=True), "VENCIDO",
                             expires_at=datetime.now(timezone.utc) - timedelta(days=1)), "expired"),
    (lambda app: make_coupon(app, make_promo(app, requires_coupon=True, min_purchase=D("999999")), "MINIMO"), "min_purchase"),
    (lambda app: make_coupon(app, make_promo(app, requires_coupon=True, applies_to="pet_types", target_ids=["cat"]), "GATOS"), "not_applicable"),
])
def test_invalid_coupons_explain_why(app, shop, setup, reason):
    codes = {"not_found": "NOEXISTE", "expired": "VENCIDO", "min_purchase": "MINIMO", "not_applicable": "GATOS"}
    setup(app)
    client = login_client(app)
    resp = checkout_with(client, shop, coupon=codes[reason])
    assert resp.status_code == 400
    assert resp.get_json()["details"]["reason"] == reason
    # The rest of the update was kept, the coupon dropped
    current = client.get("/api/v1/checkout/").get_json()
    assert current["coupon_code"] is None and current["shipping_method_id"] == shop["sm"]


def test_personal_coupon_is_private(app, shop):
    from app.auth.models import User

    owner = login_client(app)
    other = login_client(app)
    email = owner.get("/api/v1/users/me").get_json()["email"]
    pid = make_promo(app, requires_coupon=True)
    with app.app_context():
        uid = User.query.filter_by(email=email).first().id
    make_coupon(app, pid, "SOLOVOS", user_id=uid)
    assert any(c["code"] == "SOLOVOS" for c in owner.get("/api/v1/promotions/wallet").get_json()["coupons"])
    assert not any(c["code"] == "SOLOVOS" for c in other.get("/api/v1/promotions/wallet").get_json()["coupons"])
    assert checkout_with(other, shop, coupon="SOLOVOS").get_json()["details"]["reason"] == "not_found"


def test_automatic_promotion_and_global_limit(app, shop):
    make_promo(app, name="3x2 alimentos", discount_type="buy_x_pay_y", buy_quantity=3, pay_quantity=2,
               applies_to="categories", target_ids=[shop["category"]], usage_limit=1)
    first = login_client(app)
    data = checkout_with(first, shop, qty=3).get_json()
    assert D(data["discount_amount"]) == D("1000.00")
    assert first.post("/api/v1/checkout/complete").status_code == 201

    second = login_client(app)
    data = checkout_with(second, shop, qty=3).get_json()
    assert D(data["discount_amount"]) == D("0")  # limit reached: no longer offered


def test_first_purchase_only(app, shop):
    make_promo(app, name="Primera compra", discount_type="free_shipping", first_purchase_only=True)
    client = login_client(app)
    assert D(checkout_with(client, shop).get_json()["discount_amount"]) == D("500.00")
    assert client.post("/api/v1/checkout/complete").status_code == 201
    assert D(checkout_with(client, shop).get_json()["discount_amount"]) == D("0")


def test_admin_promotion_crud_and_coupons(app, shop):
    admin = login_client(app, role="admin")
    now = datetime.now(timezone.utc)
    body = {
        "name": "2da unidad al 50%", "discount_type": "nth_unit", "buy_quantity": 2, "discount_value": "50",
        "same_product_only": True, "applies_to": "categories", "target_ids": [shop["category"]],
        "start_date": now.isoformat(), "end_date": (now + timedelta(days=30)).isoformat(),
    }
    resp = admin.post("/api/v1/promotions/admin/promotions", json=body)
    assert resp.status_code == 201, resp.get_json()
    pid = resp.get_json()["id"]

    bad = admin.post("/api/v1/promotions/admin/promotions", json={**body, "discount_type": "buy_x_pay_y", "pay_quantity": 3, "buy_quantity": 2})
    assert bad.status_code == 422
    assert admin.post("/api/v1/promotions/admin/promotions", json={**body, "applies_to": "products", "target_ids": []}).status_code == 422

    coupons = admin.post(f"/api/v1/promotions/admin/promotions/{pid}/coupons", json={"quantity": 5, "prefix": "VIP"})
    assert coupons.status_code == 201 and len(coupons.get_json()) == 5
    assert all(c["code"].startswith("VIP-") for c in coupons.get_json())
    assert admin.post(f"/api/v1/promotions/admin/promotions/{pid}/coupons", json={"code": coupons.get_json()[0]["code"]}).status_code == 409

    listed = admin.get("/api/v1/promotions/admin/promotions?status=active").get_json()["items"]
    entry = next(p for p in listed if p["id"] == pid)
    assert entry["requires_coupon"] is True and entry["stats"]["coupons"] == 5

    assert admin.put(f"/api/v1/promotions/admin/promotions/{pid}/active", json={"is_active": False}).get_json()["is_active"] is False
    assert admin.delete(f"/api/v1/promotions/admin/promotions/{pid}").status_code == 200


def test_customers_cannot_manage_promotions(app):
    client = login_client(app)
    assert client.get("/api/v1/promotions/admin/promotions").status_code == 403
    assert client.post("/api/v1/promotions/admin/promotions", json={}).status_code == 403


def test_checkout_rejects_foreign_address_and_disabled_methods(app, shop):
    from app.checkout.models import ShippingMethod

    victim = login_client(app)
    victim.post("/api/v1/users/me/addresses", json={
        "street": "Privada", "number": "9", "city": "CABA", "state": "BA", "zip_code": "1000"})
    victim_addr = victim.get("/api/v1/users/me/addresses").get_json()[0]["id"]

    attacker = login_client(app)
    assert checkout_with(attacker, shop).status_code == 200
    resp = attacker.put("/api/v1/checkout/", json={"shipping_address_id": victim_addr})
    assert resp.status_code == 400

    with app.app_context():
        hidden = ShippingMethod(code=uuid.uuid4().hex[:8], name="Oculto", carrier="own", base_cost=D("0"),
                                estimated_days_min=1, estimated_days_max=1, is_active=False)
        db.session.add(hidden)
        db.session.commit()
        hidden_id = hidden.id
    assert attacker.put("/api/v1/checkout/", json={"shipping_method_id": hidden_id}).status_code == 400

    # A method disabled after being chosen blocks completion
    with app.app_context():
        db.session.get(ShippingMethod, shop["sm"]).is_active = False
        db.session.commit()
    assert attacker.post("/api/v1/checkout/complete").status_code == 400
