"""Argentine provinces: free-text names <-> canonical name <-> ISO 3166-2:AR letter
(the code most carriers use, e.g. Correo Argentino)."""
import unicodedata

PROVINCES = {
    "C": "Ciudad Autónoma de Buenos Aires",
    "B": "Buenos Aires",
    "K": "Catamarca",
    "H": "Chaco",
    "U": "Chubut",
    "X": "Córdoba",
    "W": "Corrientes",
    "E": "Entre Ríos",
    "P": "Formosa",
    "Y": "Jujuy",
    "L": "La Pampa",
    "F": "La Rioja",
    "M": "Mendoza",
    "N": "Misiones",
    "Q": "Neuquén",
    "R": "Río Negro",
    "A": "Salta",
    "J": "San Juan",
    "D": "San Luis",
    "Z": "Santa Cruz",
    "S": "Santa Fe",
    "G": "Santiago del Estero",
    "V": "Tierra del Fuego",
    "T": "Tucumán",
}

ALIASES = {
    "caba": "C", "capital federal": "C", "ciudad de buenos aires": "C", "ciudad autonoma de buenos aires": "C",
    "provincia de buenos aires": "B", "bs as": "B", "bs. as.": "B", "pba": "B",
    "tierra del fuego antartida e islas del atlantico sur": "V",
}


def _plain(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return " ".join(text.lower().replace(".", " ").split())


_BY_NAME = {_plain(name): code for code, name in PROVINCES.items()}


def province_code(name: str | None) -> str | None:
    if not name:
        return None
    if len(name.strip()) == 1 and name.strip().upper() in PROVINCES:
        return name.strip().upper()
    plain = _plain(name)
    return ALIASES.get(plain) or _BY_NAME.get(plain)


def normalize_province(name: str | None) -> str | None:
    """Canonical comparable key for a province name (None if unknown/empty)."""
    code = province_code(name)
    return code or (_plain(name) if name else None)


def province_from_cpa(postal_code: str | None) -> str | None:
    """New-format postal codes (CPA, e.g. C1425ABC) start with the province letter."""
    if postal_code and len(postal_code) >= 5 and postal_code[0].isalpha() and postal_code[0].upper() in PROVINCES:
        return PROVINCES[postal_code[0].upper()]
    return None


def numeric_postal(postal_code: str | None) -> str:
    """'C1425ABC' -> '1425'; '1425' -> '1425' (carriers usually want the 4 digits)."""
    digits = "".join(ch for ch in (postal_code or "") if ch.isdigit())
    return digits[:4]
