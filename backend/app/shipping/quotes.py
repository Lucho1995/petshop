"""Shipping quote engine.

1. A ``FulfillmentStrategy`` splits the cart into shipment groups, each with an
   origin and the methods available for it:
     - ``PerStoreFulfillment`` (today): one group per store, with the methods
       that store works with (and its own carrier contract, if any).
     - ``WarehouseFulfillment`` (future): everything ships from the warehouse.
   Switching is a config change (SHIPPING_FULFILLMENT_MODE); nothing else moves.
2. Each group is packed and quoted with every available method: live carrier
   price when it has a quote API and a connection, otherwise (or if the carrier
   doesn't answer) the method's configurable estimate.
3. Each option carries a signed, short-lived token. The checkout stores the
   token's content, never a price sent by the browser.
"""
from __future__ import annotations

import hashlib
import json
import logging
import math
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import ROUND_CEILING, Decimal

from flask import current_app
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.checkout.models import ShippingMethod, StoreShippingMethod
from app.extensions import cache, db
from app.shared.errors import AppError, ConflictError
from app.shared.http import ApiError
from app.shipping.accounts import CarrierAccountService
from app.shipping.carriers.base import Carrier, Package, Place, Quote, QuoteRequest
from app.shipping.carriers.registry import get_carrier_class
from app.shipping.estimates import covers, estimate
from app.shipping.models import CarrierAccount
from app.shipping.places import numeric_postal, province_from_cpa

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------- groups

@dataclass
class CartLine:
    variant: object      # ProductVariant
    quantity: int


@dataclass
class MethodOption:
    method: ShippingMethod
    account_id: str | None


@dataclass
class ShipmentGroup:
    key: str
    label: str
    origin: Place
    lines: list[CartLine]
    methods: list[MethodOption]
    pickup_address: str | None = None

    @property
    def subtotal(self) -> Decimal:
        return sum((Decimal(str(l.variant.price)) * l.quantity for l in self.lines), Decimal("0"))

    @property
    def content_hash(self) -> str:
        """Identifies the group's content: a quote is only valid for the same items."""
        raw = ",".join(sorted(f"{l.variant.id}:{l.quantity}" for l in self.lines))
        return hashlib.sha256(raw.encode()).hexdigest()[:16]


def _active_methods(query):
    return [m for m in query if m.is_active]


class FulfillmentStrategy(ABC):
    @abstractmethod
    def groups(self, lines: list[CartLine]) -> list[ShipmentGroup]: ...


class PerStoreFulfillment(FulfillmentStrategy):
    """Each store ships its own items, with the methods it has enabled."""

    def groups(self, lines):
        by_store: dict[str, list[CartLine]] = {}
        stores = {}
        for line in lines:
            store = line.variant.product.store
            stores[store.id] = store
            by_store.setdefault(store.id, []).append(line)

        groups = []
        for store_id, store_lines in by_store.items():
            store = stores[store_id]
            links = StoreShippingMethod.query.filter_by(store_id=store_id, is_active=True).all()
            if links:
                methods = [MethodOption(l.method, l.account_id or l.method.account_id)
                           for l in links if l.method and l.method.is_active]
            else:
                # Store hasn't configured anything yet: every platform method
                methods = [MethodOption(m, m.account_id)
                           for m in _active_methods(ShippingMethod.query.order_by(ShippingMethod.sort_order))]
            groups.append(ShipmentGroup(
                key=store_id, label=store.name,
                origin=Place(postal_code=store.postal_code or "", province=store.province, city=store.city),
                lines=store_lines, methods=methods,
                pickup_address=store.address if store.has_physical_store and store.address else None,
            ))
        return sorted(groups, key=lambda g: g.label)


class WarehouseFulfillment(FulfillmentStrategy):
    """Everything ships together from a central warehouse."""

    def groups(self, lines):
        cfg = current_app.config
        methods = [MethodOption(m, m.account_id)
                   for m in _active_methods(ShippingMethod.query.order_by(ShippingMethod.sort_order))
                   if m.provider != "store_pickup"]
        return [ShipmentGroup(
            key="warehouse", label=cfg.get("SHIPPING_WAREHOUSE_NAME") or "PetShop",
            origin=Place(cfg.get("SHIPPING_WAREHOUSE_POSTAL_CODE", ""), cfg.get("SHIPPING_WAREHOUSE_PROVINCE")),
            lines=lines, methods=methods,
        )] if lines else []


def fulfillment() -> FulfillmentStrategy:
    mode = current_app.config.get("SHIPPING_FULFILLMENT_MODE", "store")
    return WarehouseFulfillment() if mode == "warehouse" else PerStoreFulfillment()


def destination_from_address(address) -> Place:
    """A CPA postal code (C1425ABC) encodes the province: trust it over free-text input."""
    return Place(address.zip_code, province_from_cpa(address.zip_code) or address.state,
                 address.city, address.street, address.number)


# ---------------------------------------------------------------- packing

def _weight_kg(product) -> float:
    w = product.weight
    if not w:
        return float(current_app.config["SHIPPING_DEFAULT_WEIGHT_KG"])
    return w / 1000 if (product.weight_unit or "kg").lower() in ("g", "gr", "grams") else float(w)


def pack(lines: list[CartLine]) -> list[Package]:
    """One package per unit (carriers price per package); many units -> one consolidated box."""
    dl, dw, dh = current_app.config["SHIPPING_DEFAULT_DIMENSIONS_CM"]
    units = []
    for line in lines:
        p = line.variant.product
        unit = Package(_weight_kg(p), p.length_cm or dl, p.width_cm or dw, p.height_cm or dh)
        units.extend([unit] * line.quantity)
    if len(units) <= current_app.config["SHIPPING_MAX_PACKAGES"]:
        return units
    volume = sum(u.volume_cm3 for u in units)
    side = round(volume ** (1 / 3), 1)
    return [Package(sum(u.weight_kg for u in units), side, side, side)]


# ---------------------------------------------------------------- quoting

def _signer(salt: str) -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt=salt)


def _ttl() -> int:
    return int(current_app.config["SHIPPING_QUOTE_TTL_MINUTES"]) * 60


def _round_up(price: Decimal, step: int) -> Decimal:
    if step:
        price = (price / step).to_integral_value(rounding=ROUND_CEILING) * step
    return price.quantize(Decimal("0.01"))


def _build_carrier(option: MethodOption) -> Carrier | None:
    cls = get_carrier_class(option.method.provider)
    if not cls.requires_account:
        return cls()
    account = db.session.get(CarrierAccount, option.account_id) if option.account_id else None
    if not account or not account.is_active:
        return None
    return CarrierAccountService.build(account)


def _cached_quote(provider: Carrier, req: QuoteRequest, option: MethodOption) -> Quote | None:
    key_src = json.dumps([
        option.method.provider, option.account_id, req.delivery_type, req.service_code,
        numeric_postal(req.origin.postal_code), numeric_postal(req.destination.postal_code),
        req.destination.province, round(req.total_weight_kg, 1), round(req.total_volume_cm3, -2),
        str(req.declared_value.quantize(Decimal("1000"))), len(req.packages),
    ], default=str)
    key = "shipq:" + hashlib.sha256(key_src.encode()).hexdigest()
    hit = cache.get(key)
    if hit is not None:
        return None if hit == "none" else Quote(Decimal(hit["price"]), hit.get("dmin"), hit.get("dmax"), hit.get("svc"))
    quote = provider.quote(req)
    cache.set(key, "none" if quote is None else
              {"price": str(quote.price), "dmin": quote.days_min, "dmax": quote.days_max, "svc": quote.service_name},
              timeout=current_app.config["SHIPPING_QUOTE_CACHE_SECONDS"])
    return quote


def quote_option(group: ShipmentGroup, option: MethodOption, destination: Place) -> dict | None:
    m = option.method
    cls = get_carrier_class(m.provider)
    if m.delivery_type not in cls.delivery_types:
        return None
    if m.provider == "store_pickup" and not group.pickup_address:
        return None
    req = QuoteRequest(
        origin=group.origin, destination=destination, packages=pack(group.lines), declared_value=group.subtotal,
        delivery_type=m.delivery_type, service_code=m.service_code, base_cost=Decimal(str(m.base_cost or 0)),
        zones=m.zones or [], zones_only=bool(m.zones_only),
        days_min=m.estimated_days_min if m.estimated_days_min is not None else 1,
        days_max=m.estimated_days_max if m.estimated_days_max is not None else 5,
        pickup_address=group.pickup_address,
    )
    estimated = True
    provider = _build_carrier(option)
    if not covers(req):
        return None
    if m.delivery_type == "branch" and "branches" in cls.capabilities and provider is None:
        return None  # without a connection there's no branch list to choose from
    if provider is None or not cls.requires_account or not group.origin.postal_code:
        quote = cls().quote(req) if not cls.requires_account else estimate(req)
        estimated = cls.requires_account  # internal providers are exact by definition
    else:
        try:
            quote = _cached_quote(provider, req, option)
            estimated = False
        except ApiError as exc:
            logger.warning("Quote failed for %s (%s): %s. Using the estimate.", m.code, m.provider, exc)
            quote = estimate(req)
    if quote is None or quote.price is None:
        return None

    price = quote.price
    if not estimated and cls.requires_account:  # margin only on live carrier prices
        price = price * (1 + Decimal(str(m.markup_percent or 0)) / 100) + Decimal(str(m.markup_fixed or 0))
    price = _round_up(price, m.round_to or 0)
    if m.free_shipping_threshold and group.subtotal >= Decimal(str(m.free_shipping_threshold)):
        price = Decimal("0.00")

    days_min = quote.days_min or m.estimated_days_min
    days_max = max(quote.days_max or m.estimated_days_max or days_min or 0, days_min or 0)
    needs_branch = m.delivery_type == "branch" and "branches" in cls.capabilities and provider is not None
    payload = {
        "g": group.key, "h": group.content_hash, "m": m.id, "z": numeric_postal(destination.postal_code),
        "p": str(price), "d1": days_min, "d2": days_max, "dt": m.delivery_type, "e": estimated,
        "n": m.name, "c": cls.label, "nb": needs_branch,
        "pu": group.pickup_address if m.provider == "store_pickup" else None,
    }
    return {
        "method_id": m.id, "name": m.name, "description": m.description, "carrier": cls.label,
        "delivery_type": m.delivery_type, "price": str(price), "days_min": days_min, "days_max": days_max,
        "estimated": estimated, "needs_branch": needs_branch, "pickup_address": payload["pu"],
        "token": _signer("shipping-quote").dumps(payload),
    }


def quote_groups(groups: list[ShipmentGroup], destination: Place) -> list[dict]:
    out = []
    for g in groups:
        options = [o for o in (quote_option(g, opt, destination) for opt in g.methods) if o]
        out.append({
            "key": g.key, "label": g.label, "subtotal": str(g.subtotal),
            "weight_kg": round(sum(p.weight_kg for p in pack(g.lines)), 2),
            "items": [{"name": l.variant.product.name, "variant": l.variant.name, "quantity": l.quantity} for l in g.lines],
            "options": sorted(options, key=lambda o: Decimal(o["price"])),
        })
    return out


# ---------------------------------------------------------------- branches & selections

def read_quote_token(token: str) -> dict:
    try:
        return _signer("shipping-quote").loads(token, max_age=_ttl())
    except SignatureExpired:
        raise ConflictError("The shipping quote expired: quote again")
    except BadSignature:
        raise AppError("Invalid shipping quote", 422)


def branches_for(token: str, province: str | None) -> list[dict]:
    data = read_quote_token(token)
    if not data.get("nb"):
        raise AppError("This option doesn't use carrier branches")
    method = db.session.get(ShippingMethod, data["m"])
    link = StoreShippingMethod.query.filter_by(store_id=data["g"], shipping_method_id=method.id).first()
    provider = _build_carrier(MethodOption(method, (link.account_id if link else None) or method.account_id))
    if provider is None:
        return []
    cache_key = f"shipb:{method.provider}:{provider.account_id}:{data['z']}:{province}"
    rows = cache.get(cache_key)
    if rows is None:
        try:
            rows = [b.__dict__ for b in provider.branches(data["z"], province)]
        except ApiError as exc:
            logger.warning("Branches failed for %s: %s", method.code, exc)
            raise AppError("No pudimos obtener las sucursales. Probá de nuevo o elegí envío a domicilio.", 503)
        cache.set(cache_key, rows, timeout=6 * 3600)
    signer = _signer("shipping-branch")
    return [{**b, "token": signer.dumps({"m": method.id, "g": data["g"], "b": b})} for b in rows[:50]]


def resolve_selection(entry: dict, groups: dict[str, ShipmentGroup], destination_postal: str) -> dict:
    """Validate a chosen option against the *current* cart and address."""
    data = read_quote_token(entry.get("quote_token") or "")
    group = groups.get(data["g"])
    if not group or group.content_hash != data["h"]:
        raise ConflictError("Your cart changed: quote shipping again")
    if data["z"] != numeric_postal(destination_postal):
        raise ConflictError("The shipping address changed: quote shipping again")
    method = db.session.get(ShippingMethod, data["m"])
    if not method or not method.is_active:
        raise ConflictError("That shipping method is no longer available")
    branch = None
    if data.get("nb"):
        try:
            b = _signer("shipping-branch").loads(entry.get("branch_token") or "", max_age=24 * 3600)
        except BadSignature:
            raise AppError("Choose a branch for this shipping option", 422, {"branch": ["Required"]})
        if b["m"] != method.id or b["g"] != group.key:
            raise AppError("Invalid branch for this option", 422)
        branch = b["b"]
    return {
        "group_key": group.key, "group_label": group.label, "content_hash": group.content_hash,
        "method_id": method.id, "method_name": data["n"], "carrier": data["c"], "delivery_type": data["dt"],
        "price": data["p"], "days_min": data["d1"], "days_max": data["d2"], "estimated": data["e"],
        "branch": branch, "pickup_address": data.get("pu"),
        "postal_code": data["z"], "quoted_at": datetime.now(timezone.utc).isoformat(),
    }


def requote(selection: dict, group: ShipmentGroup, destination: Place) -> dict | None:
    """Fresh price for an existing selection (same method, same group)."""
    option = next((o for o in group.methods if o.method.id == selection["method_id"]), None)
    if not option:
        return None
    fresh = quote_option(group, option, destination)
    return fresh and {**selection, "price": fresh["price"], "days_min": fresh["days_min"],
                      "days_max": fresh["days_max"], "estimated": fresh["estimated"],
                      "quoted_at": datetime.now(timezone.utc).isoformat()}


def selection_age_seconds(selection: dict) -> float:
    try:
        return (datetime.now(timezone.utc) - datetime.fromisoformat(selection["quoted_at"])).total_seconds()
    except (KeyError, ValueError):
        return math.inf
