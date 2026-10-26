from decimal import Decimal

from app.shipping.carriers.base import Carrier, Quote
from app.shipping.carriers.registry import register_carrier


@register_carrier
class StorePickupCarrier(Carrier):
    key = "store_pickup"
    label = "Retiro en la tienda"
    description = "El cliente retira sin cargo en el local de la tienda (solo tiendas con local físico)."
    requires_account = False
    capabilities = frozenset({"quote"})
    delivery_types = ("store",)

    def quote(self, req):
        if not req.pickup_address:
            return None  # the store has no physical location
        return Quote(price=Decimal("0"), days_min=req.days_min, days_max=req.days_max, service_name="Retiro en tienda")
