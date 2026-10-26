"""Shared HTTP toolkit: auth strategies, codecs, retries, secret redaction."""
import json

import pytest
import requests

from app.shared.http import (
    ApiAuthError, ApiClient, ApiKey, ApiTimeout, BasicAuth, BearerToken, SoapCodec, TokenCache, TokenLogin, XmlCodec,
)


class FakeResponse:
    def __init__(self, status=200, body=b"", headers=None):
        self.status_code = status
        self.content = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.headers = headers or {}

    def json(self):
        return json.loads(self.content)


class FakeSession:
    """Records calls; ``routes`` maps (METHOD, path suffix) -> response or list of responses/exceptions."""

    def __init__(self, routes):
        self.routes = {k: (v if isinstance(v, list) else [v]) for k, v in routes.items()}
        self.calls = []

    def request(self, method, url, timeout=None, **kw):
        self.calls.append({"method": method, "url": url, **kw})
        for (m, suffix), responses in self.routes.items():
            if m == method and url.split("?")[0].endswith(suffix):
                item = responses.pop(0) if len(responses) > 1 else responses[0]
                if isinstance(item, Exception):
                    raise item
                return item
        return FakeResponse(404, {"error": "no route"})



def test_auth_strategies_set_the_right_headers():
    s = FakeSession({("GET", "/x"): FakeResponse(200, {"ok": True})})
    ApiClient("https://api.test", BearerToken("tok123"), session=s).get("/x")
    assert s.calls[-1]["headers"]["Authorization"] == "Bearer tok123"
    ApiClient("https://api.test", BasicAuth("u", "p"), session=s).get("/x")
    assert s.calls[-1]["headers"]["Authorization"] == "Basic dTpw"
    ApiClient("https://api.test", ApiKey("k1", "apikey", "query"), session=s).get("/x")
    assert s.calls[-1]["params"] == {"apikey": "k1"}


def test_token_login_is_cached_and_renewed_after_401():
    TokenCache.drop("acc-1")
    logins = []

    def login(client):
        logins.append(1)
        return f"t{len(logins)}", 3600

    s = FakeSession({("GET", "/data"): [FakeResponse(200, {"n": 1}), FakeResponse(401), FakeResponse(200, {"n": 2})]})
    client = ApiClient("https://api.test", TokenLogin("acc-1", login), session=s)
    assert client.get("/data").data == {"n": 1}
    assert client.get("/data").data == {"n": 2}  # 401 -> new login -> retried
    assert len(logins) == 2
    assert s.calls[-1]["headers"]["Authorization"] == "Bearer t2"


def test_rejected_credentials_raise_auth_error_and_secrets_are_redacted():
    s = FakeSession({("GET", "/x"): FakeResponse(403, {"error": "nope"})})
    with pytest.raises(ApiAuthError):
        ApiClient("https://api.test", BearerToken("s3cr3t-token"), session=s).get("/x")

    s = FakeSession({("GET", "/x"): requests.ConnectionError("failed for s3cr3t-token")})
    with pytest.raises(Exception) as exc:
        ApiClient("https://api.test", BearerToken("s3cr3t-token"), session=s, retries=0).get("/x")
    assert "s3cr3t-token" not in str(exc.value)


def test_timeouts_are_retried_once_then_raise():
    s = FakeSession({("GET", "/x"): [requests.Timeout(), FakeResponse(200, {"ok": 1})]})
    assert ApiClient("https://api.test", session=s).get("/x").data == {"ok": 1}
    s = FakeSession({("GET", "/x"): requests.Timeout()})
    with pytest.raises(ApiTimeout):
        ApiClient("https://api.test", session=s).get("/x")
    assert len(s.calls) == 2


def test_xml_and_soap_codecs():
    xml = XmlCodec()
    raw = xml.encode({"Cotizar": {"@version": "2", "CP": "1425", "Bulto": [{"Peso": "1"}, {"Peso": "2"}]}})
    assert b"<Cotizar version=\"2\"><CP>1425</CP><Bulto><Peso>1</Peso></Bulto><Bulto><Peso>2</Peso></Bulto>" in raw
    assert xml.decode(raw) == {"Cotizar": {"@version": "2", "CP": "1425", "Bulto": [{"Peso": "1"}, {"Peso": "2"}]}}

    soap = SoapCodec()
    env = soap.encode({"Tarifar": {"Peso": "3"}})
    assert b"Envelope" in env and b"<Tarifar><Peso>3</Peso></Tarifar>" in env
    resp = (b'<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">'
            b'<s:Body><TarifarResponse><Total>1500.5</Total></TarifarResponse></s:Body></s:Envelope>')
    assert soap.decode(resp) == {"TarifarResponse": {"Total": "1500.5"}}


def test_xml_external_entities_are_rejected():
    evil = b'<?xml version="1.0"?><!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]><r>&x;</r>'
    with pytest.raises(Exception):
        XmlCodec().decode(evil)
