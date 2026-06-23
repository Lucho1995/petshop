# MercadoPago — Guía de Configuración

## 1. Obtener Credenciales de MercadoPago

1. Crear cuenta en https://www.mercadopago.com.ar/developers
2. Ir a **Tu aplicación → Credenciales de prueba**
3. Copiar:
   - **Access Token** → `TEST-...`

## 2. Configurar Variables de Entorno

### Backend (`backend/.env`)

```bash
# MercadoPago (obtené desde https://www.mercadopago.com.ar/developers)
MERCADOPAGO_ACCESS_TOKEN=TEST-tuTokenRealAqui
```

### Configuración en Flask (`app/config.py`)

Agregar:
```python
MERCADOPAGO_ACCESS_TOKEN = os.getenv("MERCADOPAGO_ACCESS_TOKEN", "")
```

Actualizar `MercadoPagoProvider` para usar `current_app.config` en lugar de `os.getenv`.

## 3. Implementar Métodos del Provider

`app/payments/providers/mercadopago.py` — actualmente es un stub. Implementar:

```python
import mercadopago
from flask import current_app

class MercadoPagoProvider(PaymentProvider):
    def __init__(self):
        self.sdk = mercadopago.SDK(current_app.config.get("MERCADOPAGO_ACCESS_TOKEN"))
    
    def create_payment(self, amount, currency, order_id, description, customer_email, return_url, **kwargs):
        # Crear preferencia de checkout
        preference_data = {
            "items": [{
                "title": description,
                "quantity": 1,
                "unit_price": amount,
                "currency_id": currency.upper(),
            }],
            "payer": {"email": customer_email},
            "external_reference": order_id,
            "back_urls": {
                "success": f"{return_url}?success=true",
                "failure": f"{return_url}?cancel=true",
                "pending": f"{return_url}?pending=true",
            },
            "auto_return": "approved",
        }
        response = self.sdk.preference().create(preference_data)
        
        if response["status"] == 201:
            return PaymentResult(
                success=True,
                external_id=response["response"]["id"],
                status="pending",
                redirect_url=response["response"]["init_point"],
            )
        return PaymentResult(success=False, error_message=response.get("message"))
    
    def handle_webhook(self, payload, headers):
        # Procesar notificaciones IPN
        # Validar firma si es necesario
        event = payload if isinstance(payload, dict) else json.loads(payload)
        action = event.get("action", "")
        external_id = str(event.get("data", {}).get("id", ""))
        
        # Obtener estado del pago desde MP
        if action in ("payment.created", "payment.updated"):
            payment_info = self.sdk.payment().get(external_id)
            status = payment_info["response"].get("status", "pending")
            # status MP: approved, pending, in_process, rejected
            return PaymentResult(success=True, external_id=external_id, status=status)
        
        return PaymentResult(success=True, external_id=external_id, status="pending")
```

## 4. Agregar Dependencia

`requirements.txt`:
```
mercadopago==2.2.3
```

Reconstruir:
```bash
docker compose build api worker
docker compose up -d api worker
```

## 5. Configurar Webhook (IPN)

MercadoPago usa IPN (Instant Payment Notifications):

1. Ir a https://www.mercadopago.com.ar/developers/panel/ipn
2. Configurar URL: `https://tu-dominio.com/api/v1/payments/webhooks/mercadopago`
3. Seleccionar eventos: `payment` (created, updated)

Para desarrollo local, usar ngrok:
```bash
ngrok http 5001
# Usar la URL de ngrok como IPN URL
```

## 6. Crear Método de Pago en el Admin

Desde el panel de admin (`/admin/payment-methods`), crear un registro:

| Campo | Valor |
|-------|-------|
| **Código** | `mercadopago_card` |
| **Nombre** | `Tarjeta de crédito (MercadoPago)` |
| **Descripción** | `Pago con tarjeta vía MercadoPago` |
| **Proveedor** | `mercadopago` |
| **Activo** | ✅ Sí |
| **Recargo %** | `0` |
| **Cuotas** | `1, 3, 6, 12` |

## 7. Flujo de Pago

1. Frontend detecta `payment_provider === "mercadopago"`
2. Llama `paymentsApi.create({order_id, provider: "mercadopago", return_url})`
3. Backend crea preferencia en MercadoPago
4. Devuelve `redirect_url` (URL del checkout de MercadoPago)
5. Frontend redirige al usuario
6. Usuario completa el pago en MercadoPago
7. Redirige de vuelta al `return_url`
8. MercadoPago envía IPN a `/payments/webhooks/mercadopago`
9. Backend verifica estado y actualiza orden

## 8. Estados de Pago de MercadoPago

| Estado MP | Estado interno | Acción |
|-----------|---------------|--------|
| `approved` | `completed` | Confirmar orden |
| `pending` | `pending` | Esperar notificación |
| `in_process` | `processing` | Esperar |
| `rejected` | `failed` | Cancelar orden |

## 9. Troubleshooting

| Error | Causa | Solución |
|-------|-------|----------|
| `Invalid access_token` | Token no configurado o expirado | Obtener nuevo token de developers.mercadopago.com |
| La preferencia no se crea | Datos incompletos | Verificar que `items`, `payer.email` están presentes |
| No recibe IPN | URL incorrecta o no pública | Usar ngrok para desarrollo local |
