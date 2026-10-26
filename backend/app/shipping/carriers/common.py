"""Small helpers shared by carrier mappers (parsing vendor payloads)."""
from decimal import Decimal, InvalidOperation

from app.shared.config_fields import ConfigField


def base_url_field() -> ConfigField:
    return ConfigField("base_url", "URL de la API (opcional)", "url",
                       help="Dejalo vacío para usar la URL oficial según el entorno (sandbox o producción).")


def money(value) -> Decimal | None:
    try:
        return Decimal(str(value).replace(",", ".")).quantize(Decimal("0.01"))
    except (InvalidOperation, TypeError, ValueError):
        return None


def to_int(value) -> int | None:
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return None


def first(data, *path, default=None):
    """Walk dicts/lists safely: first(d, "a", 0, "b")."""
    for key in path:
        try:
            data = data[key]
        except (KeyError, IndexError, TypeError):
            return default
    return data


def find_key(data, key):
    """Depth-first search for a key in nested (XML-derived) dicts."""
    if isinstance(data, dict):
        if key in data:
            return data[key]
        values = data.values()
    elif isinstance(data, list):
        values = data
    else:
        return None
    for value in values:
        found = find_key(value, key)
        if found is not None:
            return found
    return None
