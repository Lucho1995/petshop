"""Configurable estimates: a shipping method's base price plus zone surcharges.

Used by the internal "flat_rate" carrier and as the fallback for any carrier
whose API isn't connected or doesn't answer.
"""
from decimal import Decimal

from app.shipping.carriers.base import Quote, QuoteRequest
from app.shipping.places import normalize_province


def matching_zone(zones: list, destination) -> dict | None:
    """First zone matching the destination's province or postal code prefix."""
    province = normalize_province(destination.province)
    postal = (destination.postal_code or "").upper().replace(" ", "")
    for zone in zones or []:
        states = {normalize_province(s) for s in zone.get("states") or []}
        prefixes = [str(p).upper().strip() for p in zone.get("zip_prefixes") or [] if str(p).strip()]
        if (province and province in states) or any(postal.startswith(p) for p in prefixes):
            return zone
    return None


def zone_surcharge(zones: list, destination) -> Decimal:
    zone = matching_zone(zones, destination)
    return Decimal(str(zone.get("extra_cost") or 0)) if zone else Decimal("0")


def covers(req: QuoteRequest) -> bool:
    return not req.zones_only or matching_zone(req.zones, req.destination) is not None


def estimate(req: QuoteRequest) -> Quote | None:
    """None = the method doesn't cover that destination."""
    if not covers(req):
        return None
    return Quote(price=req.base_cost + zone_surcharge(req.zones, req.destination),
                 days_min=req.days_min, days_max=req.days_max)
