# Arquitectura del Sistema de Pagos

## Visión General

El sistema de pagos sigue el patrón **Provider Pattern**, que permite soportar múltiples pasarelas de pago (MercadoPago, Stripe, etc.) mediante una interfaz común.

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend                              │
│  CheckoutPage → paymentsApi.create({provider, order_id})   │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                      Backend API                             │
│  POST /payments/  →  PaymentService.create_payment()       │
│                              │                               │
│                              ▼                               │
│  ┌──────────────────────────────────────────────┐          │
│  │         PaymentProvider (ABC)                │          │
│  │  ┌──────────────┐    ┌──────────────┐        │          │
│  │  │ MercadoPago  │    │    Stripe    │        │          │
│  │  │  Provider    │    │   Provider   │        │          │
│  │  └──────────────┘    └──────────────┘        │          │
│  └──────────────────────────────────────────────┘          │
│                              │                               │
│                              ▼                               │
│  POST /payments/webhooks/<provider>  →  handle_webhook()     │
│                              │                               │
│                              ▼                               │
│  ┌──────────────────────────────────────────────┐          │
│  │              Order & Payment                 │          │
│  │         (Modelos SQLAlchemy)                 │          │
│  └──────────────────────────────────────────────┘          │
└─────────────────────────────────────────────────────────────┘
```

## Estructura de Archivos

```
backend/app/payments/
├── __init__.py
├── models.py              # Modelo Payment
├── services.py            # PaymentService (orquestador)
├── routes.py              # Endpoints REST
├── schemas.py             # Validación Marshmallow
├── providers/
│   ├── __init__.py        # Registry + get_provider()
│   ├── base.py            # PaymentProvider (ABC)
│   ├── mercadopago.py     # MercadoPagoProvider
│   └── stripe_provider.py # StripeProvider
```

## Interfaz Base

`app/payments/providers/base.py` define la interfaz que TODO proveedor debe implementar:

```python
class PaymentProvider(ABC):
    @abstractmethod
    def create_payment(amount, currency, order_id, description, customer_email, return_url, **kwargs) -> PaymentResult
    
    @abstractmethod  
    def verify_payment(external_id: str) -> PaymentResult
    
    @abstractmethod
    def refund_payment(external_id: str, amount: float = None) -> RefundResult
    
    @abstractmethod
    def handle_webhook(payload, headers: dict) -> PaymentResult
```

## Modelo de Datos

### Payment

```python
class Payment(BaseModel):
    order_id          → UUID (FK a orders)
    provider          → "stripe" | "mercadopago" | "manual"
    external_id       → ID externo del proveedor (session_id de Stripe, payment_id de MP)
    status            → "pending" | "processing" | "completed" | "failed" | "refunded" | "cancelled"
    amount            → Decimal
    currency          → "ARS" (default)
    payment_method    → tarjeta, transferencia, etc.
    paid_at           → datetime (cuándo se completó)
    metadata_json     → dict (raw response del proveedor)
```

### Order

El estado de la orden se actualiza desde los webhooks:
- `PENDING` → `CONFIRMED` (cuando el pago es exitoso)
- `PENDING` → `CANCELLED` (cuando el pago falla)

## Registro de Proveedores

`app/payments/providers/__init__.py` mantiene un registro:

```python
_registry = {
    "mercadopago": MercadoPagoProvider,
    "stripe": StripeProvider,
}

def get_provider(name: str) -> PaymentProvider:
    """Obtiene una instancia del proveedor por nombre."""
```

## Flujo de Creación de Pago

1. **Checkout** → Se crea la orden (`CheckoutService.complete_checkout()`)
2. **Frontend** detecta `payment_provider === "stripe"`
3. **Frontend** llama `POST /payments/` con `{order_id, provider: "stripe", return_url}`
4. **PaymentService.create_payment()**:
   - Busca la orden
   - Obtiene el proveedor via `get_provider("stripe")`
   - Llama `provider.create_payment(...)`
   - Crea/actualiza el registro `Payment` en la DB
   - Devuelve `{payment_id, redirect_url, status}`
5. **Frontend** redirige al usuario a `redirect_url` (Stripe Checkout)
6. **Usuario** completa el pago en Stripe
7. **Stripe** redirige al `return_url` (frontend)
8. **Stripe** envía webhook `checkout.session.completed`
9. **Backend** valida firma y actualiza estado de pago + orden

## Webhooks

### Ruta
```
POST /api/v1/payments/webhooks/<provider_name>
```

### Procesamiento

1. Recibe payload raw (bytes para Stripe, JSON para MP)
2. Delega al proveedor para validación de firma
3. Actualiza `Payment.status`
4. Si `completed` → marca orden como `CONFIRMED`
5. Si `failed` → marca orden como `CANCELLED`

## Checkout Integration

### Backend

`app/checkout/services.py` — `complete_checkout()` devuelve:
```json
{
  "order_id": "...",
  "order_number": "PS-...",
  "total": 1500.00,
  "payment_provider": "stripe",
  "payment_method": "stripe",
  "status": "created"
}
```

### Frontend

`frontend/src/pages/CheckoutPage.tsx`:
1. Completa checkout → recibe respuesta
2. Si `payment_provider === "stripe"`:
   - Llama `paymentsApi.create()`
   - Redirige a Stripe Checkout
3. Stripe redirige a `/payment-result?success=true&session_id=...`
