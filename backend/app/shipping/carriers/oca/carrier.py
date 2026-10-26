from app.shipping.carriers.base import Carrier
from app.shipping.carriers.oca import mapper
from app.shipping.carriers.oca.client import build_client
from app.shipping.carriers.oca.config import CONFIG
from app.shipping.carriers.registry import register_carrier


@register_carrier
class OcaCarrier(Carrier):
    key = "oca"
    label = "OCA e-Pak"
    description = "Cotización por web service XML de OCA. Requiere CUIT y operativa contratada."
    capabilities = frozenset({"quote"})
    delivery_types = ("home", "branch")
    config_schema = CONFIG

    def quote(self, req):
        client = build_client(self.settings, self.environment)
        return mapper.quote_from(client.get("/Tarifar_Envio_Corporativo", params=mapper.quote_params(req, self.settings)).data)
