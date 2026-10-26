"""OCA e-Pak: quotes through OCA's XML web service. Auth: none (CUIT and
"operativa" travel as parameters). Format: XML.

IMPORTANT: endpoints and field names follow the vendor's public API docs but
have NOT been exercised against a live sandbox yet (no credentials). Base URLs
are configurable, and any vendor error makes the engine fall back to the
method's estimated price instead of breaking the checkout.
"""
from app.shipping.carriers.oca.carrier import OcaCarrier  # noqa: F401
