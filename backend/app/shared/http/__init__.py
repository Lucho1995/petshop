"""Technical HTTP toolkit for third-party APIs. Knows nothing about payments or
shipping: domains combine an AuthStrategy and a Codec into an ApiClient.

    client = ApiClient(base_url, auth=TokenLogin(...), codec=XmlCodec())
    client.post("/rates", body={...}).data
"""
from app.shared.http.auth import (  # noqa: F401
    ApiKey, AuthStrategy, BasicAuth, BearerToken, NoAuth, OAuth2ClientCredentials, OutgoingRequest, TokenCache,
    TokenLogin, basic_auth_header,
)
from app.shared.http.client import ApiClient, ApiResponse  # noqa: F401
from app.shared.http.codecs import Codec, FormCodec, JsonCodec, SoapCodec, XmlCodec  # noqa: F401
from app.shared.http.errors import ApiAuthError, ApiError, ApiTimeout, ApiUnavailable  # noqa: F401
