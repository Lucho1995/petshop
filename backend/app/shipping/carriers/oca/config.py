from app.shared.config_fields import ConfigField
from app.shipping.carriers.common import base_url_field

URLS = {"sandbox": "http://webservice.oca.com.ar/ePak_tracking_TEST/Oep_TrackEPak.asmx",
        "production": "http://webservice.oca.com.ar/ePak_tracking/Oep_TrackEPak.asmx"}

CONFIG = [
    ConfigField("cuit", "CUIT", required=True, placeholder="30-12345678-9"),
    ConfigField("operativa_home", "Operativa a domicilio", required=True),
    ConfigField("operativa_branch", "Operativa a sucursal"),
    base_url_field(),
]
