# Stripe — Guía de Configuración

## 1. Obtener Claves de Stripe

1. Crear cuenta en https://dashboard.stripe.com/
2. Activar el modo **Test** (switch arriba a la derecha)
3. Ir a **Developers → API Keys**
4. Copiar:
   - **Publishable key** → `pk_test_...`
   - **Secret key** → `sk_test_...`

## 2. Configurar Variables de Entorno

### Backend (`backend/.env`)

```bash
# Stripe (obtené desde https://dashboard.stripe.com/apikeys)
STRIPE_SECRET_KEY=sk_test_tuClaveRealAqui
STRIPE_PUBLISHABLE_KEY=pk_test_tuClaveRealAqui
STRIPE_WEBHOOK_SECRET=whsec_...  # Se obtiene al configurar el webhook
```

### Configuración en Flask (`app/config.py`)

Ya configurado:
```python
STRIPE_SECRET_KEY = os.getenv("STRIPE_SECRET_KEY", "")
STRIPE_WEBHOOK_SECRET = os.getenv("STRIPE_WEBHOOK_SECRET", "")
STRIPE_PUBLISHABLE_KEY = os.getenv("STRIPE_PUBLISHABLE_KEY", "")
```

### Reiniciar contenedores

```bash
docker compose restart api worker
```

## 3. Configurar Webhook en Stripe Dashboard

1. Ir a **Developers → Webhooks**
2. Click **Add endpoint**
3. **Endpoint URL**: `https://tu-dominio.com/api/v1/payments/webhooks/stripe`
   - Para desarrollo local: usar Stripe CLI o ngrok
4. Seleccionar eventos:
   - ✅ `checkout.session.completed`
   - ✅ `checkout.session.async_payment_failed`
   - ✅ `checkout.session.expired`
5. Copiar el **Signing secret** (`whsec_...`) y pegarlo en el `.env`

### Webhook para desarrollo local

Opción A — Stripe CLI:
```bash
stripe login
stripe listen --forward-to http://localhost:5001/api/v1/payments/webhooks/stripe
# Copiar el webhook signing secret que aparece en la terminal
```

Opción B — ngrok:
```bash
ngrok http 5001
# Usar la URL de ngrok como endpoint de webhook en Stripe Dashboard
```

## 4. Crear Método de Pago en el Admin

Desde el panel de admin (`/admin/payment-methods`), crear un registro:

| Campo | Valor |
|-------|-------|
| **Código** | `stripe` |
| **Nombre** | `Tarjeta de crédito / débito` |
| **Descripción** | `Pago seguro mediante Stripe` |
| **Proveedor** | `stripe` |
| **Activo** | ✅ Sí |
| **Recargo %** | `0` |
| **Cuotas** | `1` |

## 5. Verificar Funcionamiento

### Backend

```bash
# Verificar que la clave está cargada
docker compose exec api python -c "
from app import create_app
app = create_app()
print('Key configured:', bool(app.config.get('STRIPE_SECRET_KEY')))
"
```

### Test end-to-end

1. Agregar producto al carrito
2. Ir al checkout
3. Seleccionar Stripe
4. Click en **"Pagar con Stripe →"**
5. Redirige a Stripe Checkout
6. Usar tarjeta de prueba: `4242 4242 4242 4242`
   - Expiración: cualquier fecha futura
   - CVC: cualquier 3 dígitos
7. Completar el pago
8. Redirige a `/payment-result?success=true`

## 6. Tarjetas de Prueba

| Número | Escenario |
|--------|-----------|
| `4242 4242 4242 4242` | Pago exitoso |
| `4000 0000 0000 0002` | Pago rechazado |
| `4000 0000 0000 9995` | Fondos insuficientes |
| `4000 0000 0000 3220` | Requiere 3D Secure |

## 7. Producción

1. Activar modo **Live** en Stripe Dashboard
2. Obtener claves de producción (`sk_live_...`, `pk_live_...`)
3. Actualizar `.env` con claves de producción
4. Actualizar webhook URL a la URL de producción
5. Configurar HTTPS obligatorio

## 8. Troubleshooting

| Error | Causa | Solución |
|-------|-------|----------|
| `Invalid API Key provided` | Clave es placeholder `sk_test_...` | Reemplazar con clave real de Stripe Dashboard |
| `Invalid signature` | Webhook secret incorrecto | Verificar `STRIPE_WEBHOOK_SECRET` en `.env` |
| `Order not found` | El `order_id` no existe en la DB | Verificar que el checkout se completó correctamente |
| No redirige a Stripe | Frontend no recibe `redirect_url` | Verificar logs del backend (`docker compose logs api`) |
