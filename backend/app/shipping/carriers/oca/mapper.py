"""Our domain <-> OCA XML web service."""
from app.shipping.carriers.base import Quote, QuoteRequest
from app.shipping.carriers.common import find_key, first, money, to_int
from app.shipping.places import numeric_postal


def quote_params(req: QuoteRequest, settings: dict) -> dict:
    operativa = settings.get("operativa_branch" if req.delivery_type == "branch" else "operativa_home")
    return {
        "PesoTotal": round(req.total_weight_kg, 2),
        "VolumenTotal": round(req.total_volume_cm3 / 1_000_000, 4),  # m3
        "CodigoPostalOrigen": numeric_postal(req.origin.postal_code),
        "CodigoPostalDestino": numeric_postal(req.destination.postal_code),
        "CantidadPaquetes": len(req.packages),
        "ValorDeclarado": str(req.declared_value),
        "Cuit": settings.get("cuit"),
        "Operativa": operativa,
    }


def quote_from(data) -> Quote | None:
    row = find_key(data or {}, "Table")
    row = row[0] if isinstance(row, list) else row
    price = money(first(row, "Total"))
    if price is None:
        return None
    days = to_int(first(row, "PlazoEntrega"))
    return Quote(price=price, days_min=days, days_max=days, raw=row)
