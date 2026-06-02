from app.shipping.adapters.base import ShippingAdapter
from app.shipping.adapters.oca import OCAAdapter
from app.shipping.adapters.andreani import AndreaniAdapter
from app.shipping.adapters.correo_argentino import CorreoArgentinoAdapter


_registry: dict[str, type[ShippingAdapter]] = {
    "oca": OCAAdapter,
    "andreani": AndreaniAdapter,
    "correo_argentino": CorreoArgentinoAdapter,
}


def get_adapter(name: str) -> ShippingAdapter:
    adapter_cls = _registry.get(name)
    if not adapter_cls:
        raise ValueError(f"Unknown shipping carrier: {name}")
    return adapter_cls()


def register_adapter(name: str, adapter_cls: type[ShippingAdapter]) -> None:
    _registry[name] = adapter_cls
