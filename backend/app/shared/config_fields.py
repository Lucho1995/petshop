"""Declarative configuration for third-party connectors.

A connector (carrier, payment gateway...) lists the fields it needs; the admin
form is generated from that list and submitted values are split into
``settings`` (plain) and ``secrets`` (to be encrypted).
"""
from dataclasses import asdict, dataclass
from decimal import Decimal, InvalidOperation

from app.shared.errors import AppError

FIELD_TYPES = ("text", "secret", "number", "boolean", "select", "url", "textarea")


@dataclass(frozen=True)
class ConfigField:
    key: str
    label: str
    type: str = "text"            # one of FIELD_TYPES; "secret" is encrypted and never returned
    required: bool = False
    help: str = ""
    default: object = None
    options: tuple = ()           # for "select": ((value, label), ...)
    placeholder: str = ""

    @property
    def secret(self) -> bool:
        return self.type == "secret"

    def to_dict(self) -> dict:
        d = asdict(self)
        d["options"] = [{"value": v, "label": lbl} for v, lbl in self.options]
        d["secret"] = self.secret
        return d


def _coerce(f: ConfigField, value):
    if value is None or value == "":
        return None
    if f.type == "number":
        try:
            return str(Decimal(str(value)))
        except InvalidOperation:
            raise AppError(f"'{f.label}' must be a number", 422, {f.key: ["Must be a number"]})
    if f.type == "boolean":
        return value in (True, "true", "1", 1, "on")
    if f.type == "select" and value not in {v for v, _ in f.options}:
        raise AppError(f"Invalid value for '{f.label}'", 422, {f.key: ["Invalid option"]})
    if f.type == "url" and not str(value).startswith(("https://", "http://")):
        raise AppError(f"'{f.label}' must be a URL", 422, {f.key: ["Must be a URL"]})
    value = str(value).strip()
    if len(value) > 4000:
        raise AppError(f"'{f.label}' is too long", 422, {f.key: ["Too long"]})
    return value


def split_config(schema: list[ConfigField], data: dict, current_secrets: dict | None = None) -> tuple[dict, dict]:
    """Validate submitted values against the schema -> (settings, secrets).

    Secrets left blank keep their current value, so the admin never has to
    re-type (or see) a stored secret. Unknown keys are ignored.
    """
    current_secrets = current_secrets or {}
    settings, secrets = {}, {}
    errors = {}
    for f in schema:
        raw = data.get(f.key)
        if f.secret:
            value = _coerce(f, raw) if raw not in (None, "") else current_secrets.get(f.key)
            if value is not None:
                secrets[f.key] = value
        else:
            value = _coerce(f, raw if raw is not None else f.default)
            if value is not None:
                settings[f.key] = value
        if f.required and value in (None, ""):
            errors[f.key] = ["Required"]
    if errors:
        raise AppError("Missing required configuration", 422, errors)
    return settings, secrets

