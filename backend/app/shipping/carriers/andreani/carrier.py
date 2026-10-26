from app.shared.http import OutgoingRequest
from app.shipping.carriers.andreani import mapper
from app.shipping.carriers.andreani.client import build_client
from app.shipping.carriers.andreani.config import CONFIG
from app.shipping.carriers.base import Carrier, CheckResult
from app.shipping.carriers.registry import register_carrier
from app.shipping.places import numeric_postal


@register_carrier
class AndreaniCarrier(Carrier):
    key = "andreani"
    label = "Andreani"
    description = "Envíos a domicilio y a sucursal Andreani. Requiere contrato comercial."
    capabilities = frozenset({"quote", "branches"})
    delivery_types = ("home", "branch")
    config_schema = CONFIG

    def _client(self):
        return build_client(self.settings, self.secrets, self.environment, self.account_id)

    def test_connection(self):
        client = self._client()
        client.auth.invalidate()
        client.auth.apply(OutgoingRequest("GET", ""), client)  # forces a login
        return CheckResult(True, "Login correcto en Andreani")

    def quote(self, req):
        return mapper.quote_from(self._client().get("/v1/tarifas", params=mapper.quote_params(req, self.settings)).data)

    def branches(self, postal_code, province=None):
        data = self._client().get("/v2/sucursales", params={"codigoPostal": numeric_postal(postal_code)}).data
        return mapper.branches_from(data or [])
