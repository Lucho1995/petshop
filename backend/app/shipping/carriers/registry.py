"""Carrier registry: ``@register_carrier`` on a class makes it available to the
admin (catalog + connection form), shipping methods and the quote engine."""
import importlib

from app.shipping.carriers.base import Carrier

# Carrier packages loaded on first use (each registers itself on import)
INSTALLED = ("andreani", "correo_argentino", "oca", "flat_rate", "store_pickup")

_carriers: dict[str, type[Carrier]] = {}


def register_carrier(cls: type[Carrier]) -> type[Carrier]:
    _carriers[cls.key] = cls
    return cls


def get_carrier_class(key: str) -> type[Carrier]:
    _load()
    cls = _carriers.get(key)
    if not cls:
        raise KeyError(f"Unknown carrier: {key}")
    return cls


def carrier_catalog() -> list[dict]:
    _load()
    return [cls.catalog_entry() for _, cls in sorted(_carriers.items())]


def _load() -> None:
    for name in INSTALLED:
        importlib.import_module(f"app.shipping.carriers.{name}")
