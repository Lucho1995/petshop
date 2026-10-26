"""Mercado Pago (Checkout Pro). Auth: Bearer access token. Format: JSON.

Not implemented yet (phase 3): every call answers "not available" instead of
pretending a payment was created.
"""
from app.payments.gateways.mercadopago.gateway import MercadoPagoGateway  # noqa: F401
