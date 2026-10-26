"""Wire formats: what a vendor API speaks (JSON, XML, SOAP, form-encoded).

Responses are parsed with defusedxml: no external entities or entity bombs.
"""
from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from abc import ABC, abstractmethod
from typing import Any
from urllib.parse import urlencode

from defusedxml import ElementTree as SafeET


class Codec(ABC):
    content_type: str = ""
    accept: str = "*/*"

    @abstractmethod
    def encode(self, body: Any) -> bytes | None: ...

    @abstractmethod
    def decode(self, raw: bytes) -> Any: ...


class JsonCodec(Codec):
    content_type = "application/json"
    accept = "application/json"

    def encode(self, body):
        return None if body is None else json.dumps(body, default=str).encode()

    def decode(self, raw):
        return json.loads(raw) if raw and raw.strip() else None


class FormCodec(Codec):
    """application/x-www-form-urlencoded request, JSON (or text) response."""

    content_type = "application/x-www-form-urlencoded"
    accept = "application/json"

    def encode(self, body):
        return None if body is None else urlencode(body, doseq=True).encode()

    def decode(self, raw):
        try:
            return json.loads(raw) if raw else None
        except ValueError:
            return raw.decode(errors="replace")


def _dict_to_xml(parent: ET.Element, data: Any) -> None:
    if isinstance(data, dict):
        for key, value in data.items():
            if key.startswith("@"):
                parent.set(key[1:], str(value))
            elif isinstance(value, list):
                for item in value:
                    _dict_to_xml(ET.SubElement(parent, key), item)
            else:
                _dict_to_xml(ET.SubElement(parent, key), value)
    elif data is not None:
        parent.text = str(data)


def _xml_to_dict(el: ET.Element) -> Any:
    tag = el.tag.split("}", 1)[-1]  # drop namespaces
    children = list(el)
    if not children and not el.attrib:
        return {tag: (el.text or "").strip()}
    out: dict = {f"@{k.split('}', 1)[-1]}": v for k, v in el.attrib.items()}
    for child in children:
        (ctag, cval), = _xml_to_dict(child).items()
        if ctag in out:
            out[ctag] = out[ctag] if isinstance(out[ctag], list) else [out[ctag]]
            out[ctag].append(cval)
        else:
            out[ctag] = cval
    if el.text and el.text.strip() and not children:
        out["#text"] = el.text.strip()
    return {tag: out}


class XmlCodec(Codec):
    """Body is ``{"RootTag": {...}}``; responses are parsed safely (no XXE / entity bombs)."""

    content_type = "application/xml; charset=utf-8"
    accept = "application/xml, text/xml"

    def encode(self, body):
        if body is None:
            return None
        (root_tag, content), = body.items()
        root = ET.Element(root_tag)
        _dict_to_xml(root, content)
        return ET.tostring(root, encoding="utf-8", xml_declaration=True)

    def decode(self, raw):
        if not raw or not raw.strip():
            return None
        return _xml_to_dict(SafeET.fromstring(raw))


class SoapCodec(XmlCodec):
    """SOAP 1.1: wraps the body in an Envelope and unwraps the response Body."""

    content_type = "text/xml; charset=utf-8"
    ENV = "http://schemas.xmlsoap.org/soap/envelope/"

    def encode(self, body):
        if body is None:
            return None
        env = ET.Element(f"{{{self.ENV}}}Envelope")
        body_el = ET.SubElement(env, f"{{{self.ENV}}}Body")
        (op, content), = body.items()
        _dict_to_xml(ET.SubElement(body_el, op), content)
        return ET.tostring(env, encoding="utf-8", xml_declaration=True)

    def decode(self, raw):
        data = super().decode(raw)
        if not data:
            return data
        envelope = data.get("Envelope", data)
        return envelope.get("Body", envelope) if isinstance(envelope, dict) else envelope


CODECS: dict[str, type[Codec]] = {"json": JsonCodec, "xml": XmlCodec, "soap": SoapCodec, "form": FormCodec}
