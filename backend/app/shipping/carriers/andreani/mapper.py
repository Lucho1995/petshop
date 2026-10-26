"""Our domain <-> Andreani payloads."""
from app.shipping.carriers.base import Branch, Quote, QuoteRequest
from app.shipping.carriers.common import first, money
from app.shipping.places import numeric_postal


def quote_params(req: QuoteRequest, settings: dict) -> dict:
    contract = settings.get("contract_branch" if req.delivery_type == "branch" else "contract_home") or req.service_code
    params = {
        "cpDestino": numeric_postal(req.destination.postal_code),
        "contrato": contract,
        "cliente": settings.get("client_number"),
    }
    if settings.get("origin_branch"):
        params["sucursalOrigen"] = settings["origin_branch"]
    for i, pkg in enumerate(req.packages):
        params[f"bultos[{i}][kilos]"] = round(pkg.weight_kg, 2)
        params[f"bultos[{i}][volumen]"] = round(pkg.volume_cm3)
        params[f"bultos[{i}][valorDeclarado]"] = str(req.declared_value)
    return params


def quote_from(data) -> Quote | None:
    price = money(first(data, "tarifaConIva", "total"))
    return Quote(price=price, raw=data) if price is not None else None


def branches_from(data) -> list[Branch]:
    out = []
    for b in data if isinstance(data, list) else []:
        addr = b.get("direccion") or {}
        out.append(Branch(
            id=str(b.get("id")), name=b.get("descripcion") or b.get("nomenclatura") or "Sucursal Andreani",
            address=" ".join(str(x) for x in (addr.get("calle"), addr.get("numero")) if x),
            city=addr.get("localidad"), postal_code=addr.get("codigoPostal"), province=addr.get("provincia"),
            hours=b.get("horarioDeAtencion"),
        ))
    return out
