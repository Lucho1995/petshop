"""Carrier contract: what every shipping company (or internal pricing rule) implements."""
from dataclasses import dataclass, field
from decimal import Decimal
from typing import ClassVar

from app.shared.config_fields import ConfigField


@dataclass
class Place:
    postal_code: str
    province: str | None = None     # name as stored in addresses ("Buenos Aires", "CABA"...)
    city: str | None = None
    street: str | None = None
    number: str | None = None


@dataclass
class Package:
    weight_kg: float                # real weight
    length_cm: float
    width_cm: float
    height_cm: float

    @property
    def volume_cm3(self) -> float:
        return self.length_cm * self.width_cm * self.height_cm


@dataclass
class QuoteRequest:
    origin: Place
    destination: Place
    packages: list[Package]
    declared_value: Decimal
    delivery_type: str = "home"     # home | branch | store
    service_code: str | None = None
    # The shipping method's own pricing: internal carriers use it, and it is the
    # fallback estimate when a carrier's API doesn't answer
    base_cost: Decimal = Decimal("0")
    zones: list = field(default_factory=list)
    zones_only: bool = False        # the method only covers its listed zones
    days_min: int = 1
    days_max: int = 5
    pickup_address: str | None = None

    @property
    def total_weight_kg(self) -> float:
        return sum(p.weight_kg for p in self.packages)

    @property
    def total_volume_cm3(self) -> float:
        return sum(p.volume_cm3 for p in self.packages)


@dataclass
class Quote:
    price: Decimal
    days_min: int | None = None
    days_max: int | None = None
    service_name: str | None = None
    raw: dict | None = None


@dataclass
class Branch:
    id: str
    name: str
    address: str
    city: str | None = None
    postal_code: str | None = None
    province: str | None = None
    hours: str | None = None


@dataclass
class CheckResult:
    ok: bool
    message: str = ""


class Carrier:
    """A shipping company, or an internal pricing rule (fixed price, store pickup).

    Subclasses declare who they are, the configuration they need and what they
    can do. The engine checks ``capabilities``, never carrier names:
    "quote" (live prices), "branches" (pickup at carrier branches), "label", "tracking".
    """

    key: ClassVar[str]
    label: ClassVar[str]
    description: ClassVar[str] = ""
    config_schema: ClassVar[list[ConfigField]] = []
    capabilities: ClassVar[frozenset] = frozenset()
    delivery_types: ClassVar[tuple] = ("home",)
    requires_account: ClassVar[bool] = True   # False: internal rules, no credentials

    def __init__(self, settings: dict | None = None, secrets: dict | None = None,
                 environment: str = "sandbox", account_id: str | None = None):
        self.settings = settings or {}
        self.secrets = secrets or {}
        self.environment = environment
        self.account_id = account_id

    def setting(self, key: str, default=None):
        value = self.settings.get(key)
        return default if value in (None, "") else value

    def test_connection(self) -> CheckResult:
        return CheckResult(True, "Sin conexión externa para probar")

    def quote(self, req: QuoteRequest) -> Quote | None:
        """Price for this request, or None if the destination isn't served.
        Raise ApiError if the vendor can't be reached (the estimate applies)."""
        raise NotImplementedError

    def branches(self, postal_code: str, province: str | None = None) -> list[Branch]:
        return []

    @classmethod
    def catalog_entry(cls) -> dict:
        return {
            "key": cls.key,
            "label": cls.label,
            "description": cls.description,
            "requires_account": cls.requires_account,
            "capabilities": sorted(cls.capabilities),
            "delivery_types": list(cls.delivery_types),
            "fields": [f.to_dict() for f in cls.config_schema],
        }
