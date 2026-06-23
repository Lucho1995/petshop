# Documentación del Sistema de Pagos

## Índice

| Archivo | Contenido |
|---------|-----------|
| [01-arquitectura.md](01-arquitectura.md) | Arquitectura general, modelos, registro de proveedores |
| [02-stripe-setup.md](02-stripe-setup.md) | Configuración paso a paso de Stripe |
| [03-mercadopago-setup.md](03-mercadopago-setup.md) | Configuración paso a paso de MercadoPago |
| [04-agregar-proveedor.md](04-agregar-proveedor.md) | Guía para agregar cualquier nuevo proveedor |
| [05-flujo-frontend-backend.md](05-flujo-frontend-backend.md) | Secuencia completa frontend → backend con código |

## Estado Actual de Proveedores

| Proveedor | Estado | Notas |
|-----------|--------|-------|
| **Stripe** | ✅ Implementado | Checkout Sessions, webhooks validados, redirección funcionando |
| **MercadoPago** | ⚠️ Stub | Provider existe pero métodos son placeholders. Requiere implementar `create_payment` y `handle_webhook` con el SDK real |
| **Manual** | ✅ Funcional | Transferencia, efectivo, contra-entrega. Sin integración externa |

## Quick Start

### Para usar Stripe

1. [Configurar claves](02-stripe-setup.md#2-configurar-variables-de-entorno)
2. [Crear método de pago en admin](02-stripe-setup.md#4-crear-método-de-pago-en-el-admin)
3. [Configurar webhook](02-stripe-setup.md#3-configurar-webhook-en-stripe-dashboard)
4. Probar con tarjeta `4242 4242 4242 4242`

### Para implementar MercadoPago

1. [Obtener credenciales](03-mercadopago-setup.md#1-obtener-credenciales-de-mercadopago)
2. [Implementar provider](03-mercadopago-setup.md#3-implementar-métodos-del-provider)
3. [Configurar IPN](03-mercadopago-setup.md#5-configurar-webhook-ipn)

### Para agregar un proveedor nuevo

Ver [04-agregar-proveedor.md](04-agregar-proveedor.md) — guía paso a paso.

## Estructura del Sistema

```
┌─────────────────────────────────────────────────────────────┐
│  Frontend (React)                                              │
│  ├── CheckoutPage.tsx     → selección de método + redirección  │
│  ├── PaymentResultPage.tsx → página de éxito/cancelación     │
│  └── api/payments.ts      → cliente HTTP para pagos            │
├─────────────────────────────────────────────────────────────┤
│  Backend (Flask)                                               │
│  ├── payments/services.py → orquestador principal             │
│  ├── payments/routes.py   → endpoints REST                    │
│  ├── payments/providers/  → implementaciones por proveedor    │
│  └── checkout/services.py → creación de orden                 │
└─────────────────────────────────────────────────────────────┘
```

## Contacto / Soporte

- Stripe: https://stripe.com/support
- MercadoPago: https://www.mercadopago.com.ar/ayuda
- Webhook testing: usar Stripe CLI o ngrok para desarrollo local
