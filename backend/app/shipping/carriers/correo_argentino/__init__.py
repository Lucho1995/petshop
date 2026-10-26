"""Correo Argentino (MiCorreo API): home and branch delivery.
Auth: user/password -> Bearer token. Format: JSON.

IMPORTANT: endpoints and field names follow the vendor's public API docs but
have NOT been exercised against a live sandbox yet (no credentials). Base URLs
are configurable, and any vendor error makes the engine fall back to the
method's estimated price instead of breaking the checkout.
"""
from app.shipping.carriers.correo_argentino.carrier import CorreoArgentinoCarrier  # noqa: F401
