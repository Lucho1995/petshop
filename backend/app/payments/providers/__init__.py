from app.payments.providers.base import PaymentProvider
from app.payments.providers.mercadopago import MercadoPagoProvider
from app.payments.providers.stripe_provider import StripeProvider


_registry: dict[str, type[PaymentProvider]] = {
    "mercadopago": MercadoPagoProvider,
    "stripe": StripeProvider,
}


def get_provider(name: str) -> PaymentProvider:
    provider_cls = _registry.get(name)
    if not provider_cls:
        raise ValueError(f"Unknown payment provider: {name}")
    return provider_cls()


def register_provider(name: str, provider_cls: type[PaymentProvider]) -> None:
    _registry[name] = provider_cls
