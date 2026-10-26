"""Promotion engine: pure discount math over a cart (no DB access).

Selection rules:
  * Item discounts: stackable promotions add up; a non-stackable one is used
    alone when it beats the sum of the stackable ones (best deal wins).
  * Shipping discounts are chosen separately (the best one) and always combine
    with item discounts.
  * Item discounts never exceed the items subtotal; shipping discounts never
    exceed the shipping cost.
"""
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

from app.promotions.models import Promotion

CENT = Decimal("0.01")
ZERO = Decimal("0")


def money(value) -> Decimal:
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


@dataclass(frozen=True)
class Line:
    product_id: str
    store_id: str
    pet_type: str | None
    category_ids: frozenset
    unit_price: Decimal
    quantity: int

    @property
    def total(self) -> Decimal:
        return self.unit_price * self.quantity


@dataclass
class Result:
    promotion: Promotion
    amount: Decimal
    target: str  # "items" | "shipping"
    coupon_code: str | None = None

    def to_dict(self) -> dict:
        return {
            "promotion_id": self.promotion.id,
            "name": self.promotion.name,
            "kind": self.promotion.discount_type,
            "target": self.target,
            "amount": str(self.amount),
            "coupon_code": self.coupon_code,
        }


@dataclass
class Evaluation:
    applied: list = field(default_factory=list)
    items_discount: Decimal = ZERO
    shipping_discount: Decimal = ZERO

    @property
    def total_discount(self) -> Decimal:
        return self.items_discount + self.shipping_discount


# --- Scope ---

def eligible_lines(promo: Promotion, lines: list[Line]) -> list[Line]:
    targets = set(promo.target_ids or [])
    out = []
    for line in lines:
        if promo.store_id and line.store_id != promo.store_id:
            continue
        scope = promo.applies_to or Promotion.Scope.ALL
        if scope == Promotion.Scope.PRODUCTS and line.product_id not in targets:
            continue
        if scope == Promotion.Scope.CATEGORIES and not (line.category_ids & targets):
            continue
        if scope == Promotion.Scope.PET_TYPES and line.pet_type not in targets:
            continue
        if scope == Promotion.Scope.STORES and line.store_id not in targets:
            continue
        out.append(line)
    return out


def _units(lines: list[Line]) -> list[Decimal]:
    """One price per unit, most expensive first."""
    units = [l.unit_price for l in lines for _ in range(l.quantity)]
    return sorted(units, reverse=True)


def _by_product(lines: list[Line]) -> list[list[Line]]:
    groups: dict[str, list[Line]] = {}
    for l in lines:
        groups.setdefault(l.product_id, []).append(l)
    return list(groups.values())


# --- Discount per kind ---

def _buy_x_pay_y(lines: list[Line], x: int, y: int) -> Decimal:
    """In every full group of X units (priciest first) the X-Y cheapest are free."""
    units = _units(lines)
    free = ZERO
    for start in range(0, len(units) - x + 1, x):
        group = units[start : start + x]
        free += sum(group[y:], ZERO)
    return free


def _nth_unit(lines: list[Line], n: int, percent: Decimal) -> Decimal:
    """Every Nth unit gets `percent` off; the discounted unit is the cheapest of its group."""
    units = _units(lines)
    off = ZERO
    for start in range(0, len(units) - n + 1, n):
        off += units[start + n - 1] * percent / 100
    return off


def _volume_percent(tiers: list[dict], units: int) -> Decimal:
    best = ZERO
    for tier in tiers or []:
        if units >= int(tier.get("min_quantity", 0)):
            best = max(best, Decimal(str(tier.get("percent", 0))))
    return best


def check(promo: Promotion, lines: list[Line], shipping_cost: Decimal) -> tuple[Decimal, str, str | None]:
    """Return (amount, target, reason_if_not_applicable) for one promotion."""
    target = "shipping" if promo.discount_type == Promotion.Kind.FREE_SHIPPING else "items"
    eligible = eligible_lines(promo, lines)
    if not eligible:
        return ZERO, target, "not_applicable"

    base = sum((l.total for l in eligible), ZERO)
    units = sum(l.quantity for l in eligible)
    if promo.min_purchase and base < Decimal(promo.min_purchase):
        return ZERO, target, "min_purchase"
    if promo.min_quantity and units < promo.min_quantity:
        return ZERO, target, "min_quantity"

    kind = promo.discount_type
    value = Decimal(promo.discount_value or 0)
    if kind == Promotion.Kind.PERCENTAGE:
        amount = base * value / 100
    elif kind == Promotion.Kind.FIXED:
        amount = min(value, base)
    elif kind == Promotion.Kind.FREE_SHIPPING:
        amount = shipping_cost
    elif kind == Promotion.Kind.BUY_X_PAY_Y:
        x, y = promo.buy_quantity or 0, promo.pay_quantity or 0
        groups = _by_product(eligible) if promo.same_product_only else [eligible]
        amount = sum((_buy_x_pay_y(g, x, y) for g in groups), ZERO)
    elif kind == Promotion.Kind.NTH_UNIT:
        n = promo.buy_quantity or 0
        groups = _by_product(eligible) if promo.same_product_only else [eligible]
        amount = sum((_nth_unit(g, n, value) for g in groups), ZERO)
    elif kind == Promotion.Kind.VOLUME:
        amount = base * _volume_percent(promo.tiers, units) / 100
    else:
        amount = ZERO

    if promo.max_discount:
        amount = min(amount, Decimal(promo.max_discount))
    amount = money(amount)
    if amount <= 0:
        reason = "no_shipping_cost" if target == "shipping" else "min_quantity"
        return ZERO, target, reason
    return amount, target, None


def evaluate(
    candidates: list[tuple[Promotion, str | None]],
    lines: list[Line],
    shipping_cost: Decimal,
) -> Evaluation:
    """Pick the promotions to apply. `candidates` = [(promotion, coupon_code or None)]."""
    subtotal = sum((l.total for l in lines), ZERO)
    results = []
    for promo, code in candidates:
        amount, target, _ = check(promo, lines, shipping_cost)
        if amount > 0:
            results.append(Result(promo, amount, target, code))

    items = [r for r in results if r.target == "items"]
    stack = sorted([r for r in items if r.promotion.stackable], key=lambda r: -r.promotion.priority)
    solo = max(
        (r for r in items if not r.promotion.stackable),
        key=lambda r: (r.amount, r.promotion.priority),
        default=None,
    )
    stack_total = sum((r.amount for r in stack), ZERO)
    chosen_items = [solo] if solo and solo.amount > stack_total else stack

    # Never discount more than the items are worth (trim the last applied)
    remaining = subtotal
    final_items = []
    for r in chosen_items:
        r.amount = min(r.amount, remaining)
        if r.amount > 0:
            final_items.append(r)
            remaining -= r.amount

    shipping = max((r for r in results if r.target == "shipping"), key=lambda r: r.amount, default=None)
    if shipping:
        shipping.amount = min(shipping.amount, shipping_cost)

    applied = final_items + ([shipping] if shipping and shipping.amount > 0 else [])
    return Evaluation(
        applied=applied,
        items_discount=money(sum((r.amount for r in final_items), ZERO)),
        shipping_discount=money(shipping.amount) if shipping else ZERO,
    )
