"""Gateway registry: ``@register_gateway`` makes a gateway available to the admin
(catalog + connection form) and to the payment service."""
import importlib

from app.payments.gateways.base import PaymentGateway

INSTALLED = ("stripe", "mercadopago")

_gateways: dict[str, type[PaymentGateway]] = {}


def register_gateway(cls: type[PaymentGateway]) -> type[PaymentGateway]:
    _gateways[cls.key] = cls
    return cls


def get_gateway_class(key: str) -> type[PaymentGateway]:
    _load()
    cls = _gateways.get(key)
    if not cls:
        raise KeyError(f"Unknown payment gateway: {key}")
    return cls


def gateway_catalog() -> list[dict]:
    _load()
    return [cls.catalog_entry() for _, cls in sorted(_gateways.items())]


def get_gateway(key: str, account=None) -> PaymentGateway:
    """Gateway instance, with the account's decrypted credentials when given."""
    cls = get_gateway_class(key)
    if account is None:
        return cls()
    from app.payments.accounts import PaymentGatewayAccountService

    return PaymentGatewayAccountService.build(account)


def _load() -> None:
    for name in INSTALLED:
        importlib.import_module(f"app.payments.gateways.{name}")
