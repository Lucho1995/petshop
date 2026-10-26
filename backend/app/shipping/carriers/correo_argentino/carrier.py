from app.shared.http import OutgoingRequest
from app.shipping.carriers.base import Carrier, CheckResult
from app.shipping.carriers.correo_argentino import mapper
from app.shipping.carriers.correo_argentino.client import build_client
from app.shipping.carriers.correo_argentino.config import CONFIG
from app.shipping.carriers.registry import register_carrier


@register_carrier
class CorreoArgentinoCarrier(Carrier):
    key = "correo_argentino"
    label = "Correo Argentino"
    description = "MiCorreo: envíos a domicilio y a sucursal. Requiere cuenta de cliente corporativo."
    capabilities = frozenset({"quote", "branches"})
    delivery_types = ("home", "branch")
    config_schema = CONFIG

    def _client(self):
        return build_client(self.settings, self.secrets, self.environment, self.account_id)

    def test_connection(self):
        client = self._client()
        client.auth.invalidate()
        client.auth.apply(OutgoingRequest("GET", ""), client)
        return CheckResult(True, "Login correcto en MiCorreo")

    def quote(self, req):
        data = self._client().post("/rates", body=mapper.rates_body(req, self.setting("customer_id"))).data
        return mapper.quote_from(data, req)

    def branches(self, postal_code, province=None):
        params = mapper.agencies_params(self.setting("customer_id"), province)
        return mapper.branches_from(self._client().get("/agencies", params=params).data or [], postal_code)
