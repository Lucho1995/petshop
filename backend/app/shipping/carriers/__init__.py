"""Shipping carriers: one self-contained package per company or internal rule.

    carriers/
      base.py        Carrier contract + domain types (QuoteRequest, Quote, Branch...)
      registry.py    @register_carrier, catalog
      common.py      payload parsing helpers
      andreani/      config.py · client.py (auth + format) · mapper.py · carrier.py
      correo_argentino/, oca/, flat_rate/, store_pickup/

Adding a carrier = adding a package here and listing it in registry.INSTALLED.
(This file imports nothing, so domain modules can import ``carriers.base``
without loading every carrier.)
"""
