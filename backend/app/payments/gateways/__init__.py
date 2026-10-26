"""Payment gateways: one self-contained package per provider.

    gateways/
      base.py        PaymentGateway contract + PaymentResult / RefundResult
      registry.py    @register_gateway, catalog, get_gateway()
      stripe/        config.py · gateway.py
      mercadopago/   config.py · client.py · gateway.py

Adding a gateway = adding a package here and listing it in registry.INSTALLED.
"""
