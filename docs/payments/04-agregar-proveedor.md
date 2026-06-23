# Cómo Agregar un Nuevo Proveedor de Pago

Esta guía explica paso a paso cómo agregar un nuevo proveedor de pago al sistema.

## Paso 1: Crear el Provider

Crear `backend/app/payments/providers/<nombre>_provider.py`:

```python
import logging
from flask import current_app

from app.payments.providers.base import PaymentProvider, PaymentResult, RefundResult

logger = logging.getLogger(__name__)


class NuevoProvider(PaymentProvider):
    def __init__(self):
        self.api_key = current_app.config.get("NUEVO_API_KEY", "")
        self.api_secret = current_app.config.get("NUEVO_API_SECRET", "")
        # Inicializar cliente del SDK si existe

    def create_payment(
        self,
        amount: float,
        currency: str,
        order_id: str,
        description: str,
        customer_email: str,
        return_url: str,
        **kwargs,
    ) -> PaymentResult:
        """Crear un pago en la pasarela externa."""
        try:
            # 1. Llamar a la API del proveedor
            # 2. Obtener el ID externo y URL de redirección
            
            external_id = "..."  # ID del pago en la pasarela
            redirect_url = "..."  # URL para redirigir al usuario
            
            logger.info("Payment created: %s for order %s", external_id, order_id)
            
            return PaymentResult(
                success=True,
                external_id=external_id,
                status="pending",
                redirect_url=redirect_url,
            )
        except Exception as exc:
            logger.exception("Payment creation failed for order %s", order_id)
            return PaymentResult(success=False, error_message=str(exc))

    def verify_payment(self, external_id: str) -> PaymentResult:
        """Verificar el estado de un pago existente."""
        try:
            # Llamar a la API del proveedor para obtener estado
            status = "completed"  # o "pending", "failed"
            return PaymentResult(success=True, external_id=external_id, status=status)
        except Exception as exc:
            logger.exception("Payment verification failed: %s", external_id)
            return PaymentResult(success=False, error_message=str(exc))

    def refund_payment(self, external_id: str, amount: float = None) -> RefundResult:
        """Reembolsar un pago."""
        try:
            # Llamar a la API de reembolso del proveedor
            return RefundResult(success=True, external_id=external_id)
        except Exception as exc:
            logger.exception("Refund failed: %s", external_id)
            return RefundResult(success=False, error_message=str(exc))

    def handle_webhook(self, payload, headers: dict) -> PaymentResult:
        """Procesar webhook del proveedor.
        
        Para proveedores que requieren validación de firma:
        - Stripe: usa `stripe.webhook.construct_event(payload_bytes, sig, secret)`
        - MP: usa `headers["X-Signature"]` o similar
        """
        try:
            # Si payload viene como bytes, parsear
            if isinstance(payload, bytes):
                import json
                data = json.loads(payload)
            else:
                data = payload
            
            # Extraer información del evento
            event_type = data.get("event_type", "")
            external_id = data.get("payment_id", "")
            
            # Mapear estados
            status_map = {
                "payment.approved": "completed",
                "payment.rejected": "failed",
                "payment.pending": "pending",
            }
            status = status_map.get(event_type, "pending")
            
            logger.info("Webhook: type=%s id=%s status=%s", event_type, external_id, status)
            
            return PaymentResult(
                success=True,
                external_id=external_id,
                status=status,
                raw_response=data,
            )
        except Exception as exc:
            logger.exception("Webhook processing failed")
            return PaymentResult(success=False, error_message=str(exc))
```

## Paso 2: Registrar el Provider

Editar `backend/app/payments/providers/__init__.py`:

```python
from app.payments.providers.base import PaymentProvider
from app.payments.providers.mercadopago import MercadoPagoProvider
from app.payments.providers.stripe_provider import StripeProvider
from app.payments.providers.nuevo_provider import NuevoProvider  # <-- IMPORTAR

_registry: dict[str, type[PaymentProvider]] = {
    "mercadopago": MercadoPagoProvider,
    "stripe": StripeProvider,
    "nuevo": NuevoProvider,  # <-- REGISTRAR
}
```

## Paso 3: Agregar Configuración

Editar `backend/app/config.py`:

```python
# Nuevo proveedor
NUEVO_API_KEY = os.getenv("NUEVO_API_KEY", "")
NUEVO_API_SECRET = os.getenv("NUEVO_API_SECRET", "")
```

Editar `backend/.env`:

```bash
NUEVO_API_KEY=tu_clave_aqui
NUEVO_API_SECRET=tu_secreto_aqui
```

## Paso 4: Agregar Dependencias

Editar `backend/requirements.txt`:

```
# Agregar SDK del nuevo proveedor si existe
nuevo-sdk==1.0.0
```

Reconstruir contenedores:
```bash
docker compose build api worker
docker compose up -d api worker
```

## Paso 5: Crear Método de Pago en la Base de Datos

Desde el panel de admin (`/admin/payment-methods`) o insertar directamente:

```python
from app.extensions import db
from app.checkout.models import PaymentMethod

pm = PaymentMethod(
    code="nuevo",
    name="Pago con Nuevo",
    description="Pagá con Nuevo",
    provider="nuevo",  # <-- debe coincidir con la key en _registry
    is_active=True,
    surcharge_percent=0,
    installments_available=[1],
)
db.session.add(pm)
db.session.commit()
```

## Paso 6: Agregar al Frontend

### Agregar icono (opcional)

Editar `frontend/src/pages/CheckoutPage.tsx`:

```tsx
{method.provider === "nuevo" ? (
  <svg className="w-6 h-6 text-blue-500 shrink-0" ...>
    {/* SVG del logo */}
  </svg>
) : method.provider === "stripe" ? (
  // ...
```

### Agregar texto del botón

```tsx
{selectedPaymentProvider === "nuevo"
  ? "Pagar con Nuevo →"
  : selectedPaymentProvider === "stripe"
  ? "Pagar con Stripe →"
  : "Confirmar pedido"
}
```

### Agregar mensaje informativo

```tsx
{selectedPaymentProvider === "nuevo" && (
  <div className="mt-3 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg text-sm text-blue-300">
    Serás redirigido a Nuevo para completar el pago.
  </div>
)}
```

## Paso 7: Configurar Webhook

1. Obtener la URL del webhook:
   ```
   POST https://tu-dominio.com/api/v1/payments/webhooks/nuevo
   ```

2. Configurar en el dashboard del proveedor

3. Validar firma si el proveedor la requiere

4. Manejar eventos relevantes en `handle_webhook()`

## Paso 8: Testing

### Test manual

```bash
# Verificar que el provider se registra correctamente
curl -X POST http://localhost:5001/api/v1/payments/ \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "order_id": "...",
    "provider": "nuevo",
    "return_url": "http://localhost/payment-result"
  }'
```

### Test del webhook

```bash
curl -X POST http://localhost:5001/api/v1/payments/webhooks/nuevo \
  -H "Content-Type: application/json" \
  -d '{
    "event_type": "payment.approved",
    "payment_id": "test-123"
  }'
```

## Checklist

- [ ] Provider implementa los 4 métodos abstractos
- [ ] Registrado en `providers/__init__.py`
- [ ] Configuración agregada en `config.py` y `.env`
- [ ] Dependencias en `requirements.txt`
- [ ] Método de pago creado en la DB (vía admin)
- [ ] Webhook configurado en el dashboard del proveedor
- [ ] Icono/texto agregado en el frontend
- [ ] Contenedores reconstruidos y reiniciados
