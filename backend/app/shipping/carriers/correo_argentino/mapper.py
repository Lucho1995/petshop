"""Our domain <-> MiCorreo payloads."""
from decimal import Decimal

from app.shipping.carriers.base import Branch, Quote, QuoteRequest
from app.shipping.carriers.common import first, money, to_int
from app.shipping.places import numeric_postal, province_code


def delivered_type(req: QuoteRequest) -> str:
    return "S" if req.delivery_type == "branch" else "D"  # S = sucursal, D = domicilio


def rates_body(req: QuoteRequest, customer_id: str) -> dict:
    largest = max(req.packages, key=lambda p: p.volume_cm3)
    return {
        "customerId": customer_id,
        "postalCodeOrigin": numeric_postal(req.origin.postal_code),
        "postalCodeDestination": numeric_postal(req.destination.postal_code),
        "deliveredType": delivered_type(req),
        "dimensions": {
            "weight": int(round(req.total_weight_kg * 1000)),  # grams
            "height": int(round(largest.height_cm)),
            "width": int(round(largest.width_cm)),
            "length": int(round(largest.length_cm)),
        },
    }


def quote_from(data, req: QuoteRequest) -> Quote | None:
    wanted = delivered_type(req)
    rates = [r for r in (data or {}).get("rates") or [] if r.get("deliveredType") in (None, wanted)]
    if not rates:
        return None
    best = min(rates, key=lambda r: money(r.get("price")) or Decimal("Infinity"))
    price = money(best.get("price"))
    if price is None:
        return None
    return Quote(price=price, days_min=to_int(best.get("deliveryTimeMin")), days_max=to_int(best.get("deliveryTimeMax")),
                 service_name=best.get("productName"), raw=best)


def agencies_params(customer_id: str, province: str | None) -> dict:
    params = {"customerId": customer_id}
    code = province_code(province)
    if code:
        params["provinceCode"] = code
    return params


def branches_from(data, postal_code: str) -> list[Branch]:
    wanted = numeric_postal(postal_code)
    out = []
    for a in data if isinstance(data, list) else []:
        addr = first(a, "location", "address", default={}) or {}
        out.append(Branch(
            id=str(a.get("code")), name=a.get("name") or "Sucursal Correo Argentino",
            address=" ".join(str(x) for x in (addr.get("streetName"), addr.get("streetNumber")) if x),
            city=addr.get("city") or addr.get("locality"), postal_code=addr.get("postalCode"),
            province=addr.get("province"),
        ))
    return sorted(out, key=lambda b: numeric_postal(b.postal_code) != wanted)  # same postal code first
