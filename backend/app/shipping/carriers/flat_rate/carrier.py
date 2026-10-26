from app.shipping.carriers.base import Carrier
from app.shipping.carriers.registry import register_carrier
from app.shipping.estimates import estimate


@register_carrier
class FlatRateCarrier(Carrier):
    key = "flat_rate"
    label = "Precio estimado"
    description = "Precio fijo configurable por método, con recargos por zona. Para mensajería propia o envíos sin cotizador."
    requires_account = False
    capabilities = frozenset({"quote"})
    delivery_types = ("home", "branch")

    def quote(self, req):
        return estimate(req)
