# Flujo Completo Frontend → Backend

## Diagrama de Secuencia

```
Usuario           Frontend              Backend API            Stripe
  │                  │                       │                   │
  │── Seleccionar Stripe ──>│               │                   │
  │                  │                       │                   │
  │── Click "Pagar con Stripe" ──>│         │                   │
  │                  │                       │                   │
  │                  │── POST /checkout/complete ──>│            │
  │                  │                       │                   │
  │                  │<── {order_id, payment_provider: "stripe"}──│
  │                  │                       │                   │
  │                  │── POST /payments/ ────>│                   │
  │                  │   {provider:"stripe", order_id, return_url}│
  │                  │                       │                   │
  │                  │                       │── create_payment()──>│
  │                  │                       │   (Checkout Session)  │
  │                  │                       │<── session.id       ──│
  │                  │                       │   redirect_url      │
  │                  │                       │                   │
  │                  │<── {redirect_url, payment_id, status}──│
  │                  │                       │                   │
  │<── Redirige a Stripe Checkout ──│       │                   │
  │                  │                       │                   │
  │── Completa pago en Stripe ────────────────────────────────>│
  │                  │                       │                   │
  │<── Redirige a /payment-result?success=true&session_id=...───│
  │                  │                       │                   │
  │                  │                       │<── Webhook:       ──│
  │                  │                       │   checkout.session. │
  │                  │                       │   completed         │
  │                  │                       │                   │
  │                  │                       │── Valida firma    │
  │                  │                       │── Actualiza pago  │
  │                  │                       │── Actualiza orden │
  │                  │                       │                   │
  │── Ve resultado  ──>│                       │                   │
```

## Detalle Paso a Paso

### 1. Usuario selecciona Stripe en el checkout

**Archivo**: `frontend/src/pages/CheckoutPage.tsx`

```tsx
// El usuario selecciona Stripe en la lista de métodos de pago
handleSelectPayment(stripeMethodId);
// Esto actualiza el estado local y llama a updateCheckoutMutation
```

### 2. Usuario clickea "Pagar con Stripe →"

**Archivo**: `frontend/src/pages/CheckoutPage.tsx` (línea 187+)

```tsx
const handleConfirm = () => {
  setCheckoutError(null);
  
  const updateData = {
    shipping_address_id: selectedAddress,
    shipping_method_id: selectedShipping,
    payment_method_id: selectedPayment,
    coupon_code: coupon || null,
    notes: notes || null,
  };
  
  if (!checkout) {
    createCheckoutMutation.mutate(undefined, {
      onSuccess: () => {
        updateCheckoutMutation.mutate(updateData, { onSuccess: doComplete });
      },
    });
  } else {
    updateCheckoutMutation.mutate(updateData, { onSuccess: doComplete });
  }
};
```

**Importante**: `updateData` incluye `payment_method_id` para asegurar que Stripe se guarda en el checkout.

### 3. Frontend completa el checkout

**API**: `POST /api/v1/checkout/complete`

**Archivo backend**: `backend/app/checkout/services.py` (línea 86+)

```python
@staticmethod
def complete_checkout(user_id: str) -> dict:
    # 1. Obtiene checkout activo
    checkout = Checkout.query.filter_by(user_id=user_id, status="active").first()
    
    # 2. Valida que tenga todo seleccionado
    if not checkout.shipping_address_id: raise AppError("Shipping address required")
    if not checkout.shipping_method_id: raise AppError("Shipping method required")
    if not checkout.payment_method_id: raise AppError("Payment method required")
    
    # 3. Crea la orden
    order = Order(...)
    db.session.add(order)
    db.session.flush()
    
    # 4. Crea los items de la orden
    for cart_item in cart.items:
        item = OrderItem(...)
        InventoryService.reserve_stock(variant.id, quantity)
    
    # 5. Limpia el carrito
    CartItem.query.filter_by(cart_id=cart.id).delete()
    
    # 6. Marca checkout como completado
    checkout.status = "completed"
    checkout.order_id = order.id
    db.session.commit()
    
    # 7. Devuelve info del pago
    return {
        "order_id": order.id,
        "order_number": order.order_number,
        "total": float(order.total),
        "payment_provider": payment_method.provider,  # "stripe"
        "payment_method": payment_method.code,
        "status": "created",
    }
```

### 4. Frontend detecta Stripe y crea el pago

**Archivo**: `frontend/src/pages/CheckoutPage.tsx` (línea 98+)

```tsx
if (data.payment_provider === "stripe" && data.order_id) {
  setIsRedirectingToStripe(true);
  const returnUrl = `${window.location.origin}/payment-result`;
  
  paymentsApi
    .create({
      order_id: data.order_id,
      provider: "stripe",
      return_url: returnUrl
    })
    .then((paymentRes) => {
      // Redirige al usuario a Stripe Checkout
      window.location.href = paymentRes.data.redirect_url;
    })
    .catch((err) => {
      setIsRedirectingToStripe(false);
      setCheckoutError(err?.response?.data?.message);
    });
}
```

**API**: `POST /api/v1/payments/`

**Archivo backend**: `backend/app/payments/services.py` (línea 12+)

```python
@staticmethod
def create_payment(user_id: str, data: dict) -> dict:
    # 1. Busca la orden
    order = Order.query.filter_by(id=data["order_id"], user_id=user_id).first()
    if not order:
        raise NotFoundError("Order not found")
    
    # 2. Verifica que no tenga pago ya
    if order.payment and order.payment.status in ("completed", "processing"):
        raise AppError("Payment already initiated")
    
    # 3. Obtiene el provider
    provider = get_provider(data["provider"])  # StripeProvider()
    
    # 4. Crea el pago en Stripe
    result = provider.create_payment(
        amount=float(order.total),
        currency=order.currency,
        order_id=order.id,
        description=f"PetShop Order {order.order_number}",
        customer_email=order.user.email,
        return_url=data["return_url"],
    )
    
    if not result.success:
        raise AppError(f"Payment creation failed: {result.error_message}")
    
    # 5. Guarda el pago en la DB
    payment = Payment(
        order_id=order.id,
        provider="stripe",
        external_id=result.external_id,  # Stripe session ID
        status=result.status,            # "pending"
        amount=order.total,
        currency=order.currency,
    )
    db.session.add(payment)
    db.session.commit()
    
    # 6. Devuelve al frontend
    return {
        "payment_id": payment.id,
        "redirect_url": result.redirect_url,  # URL de Stripe Checkout
        "status": payment.status,
    }
```

### 5. Backend crea Stripe Checkout Session

**Archivo**: `backend/app/payments/providers/stripe_provider.py` (línea 22+)

```python
def create_payment(self, amount, currency, order_id, description, customer_email, return_url, **kwargs):
    order = Order.query.get(order_id)
    if not order:
        return PaymentResult(success=False, error_message="Order not found")
    
    # Crea line_items desde los items de la orden
    line_items = []
    for item in order.items:
        line_items.append({
            "price_data": {
                "currency": currency.lower(),
                "product_data": {"name": f"{item.product_name} — {item.variant_name}"},
                "unit_amount": int(item.unit_price * 100),  # cents
            },
            "quantity": item.quantity,
        })
    
    # Crea la sesión de checkout
    session = stripe.checkout.Session.create(
        payment_method_types=["card"],
        line_items=line_items,
        mode="payment",
        success_url=f"{return_url}?success=true&session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{return_url}?cancel=true",
        client_reference_id=order_id,
        customer_email=customer_email,
        metadata={"order_number": order.order_number, "order_id": order_id},
    )
    
    return PaymentResult(
        success=True,
        external_id=session.id,
        status="pending",
        redirect_url=session.url,
    )
```

### 6. Usuario es redirigido a Stripe

Frontend recibe `redirect_url` y ejecuta:
```js
window.location.href = paymentRes.data.redirect_url;
```

El usuario ve la página de Stripe Checkout donde ingresa datos de tarjeta.

### 7. Stripe redirige de vuelta

Después del pago, Stripe redirige a:
- Éxito: `http://localhost/payment-result?success=true&session_id=cs_test_...`
- Cancelación: `http://localhost/payment-result?cancel=true`

**Archivo**: `frontend/src/pages/PaymentResultPage.tsx`

```tsx
const success = searchParams.get("success") === "true";
const cancel = searchParams.get("cancel") === "true";

if (success) {
  return <SuccessMessage />;
}
if (cancel) {
  return <CancelMessage />;
}
```

### 8. Stripe envía webhook

Stripe envía un evento al endpoint configurado:
```
POST /api/v1/payments/webhooks/stripe
```

**Archivo backend**: `backend/app/payments/routes.py`

```python
@payments_bp.route("/webhooks/<provider_name>", methods=["POST"])
def payment_webhook(provider_name):
    # Pasa el body RAW para que Stripe valide la firma
    PaymentService.handle_webhook(
        provider_name,
        request.get_data(),  # bytes (no parsed JSON)
        dict(request.headers),
    )
    return jsonify({"received": True}), 200
```

### 9. Backend procesa el webhook

**Archivo**: `backend/app/payments/services.py` (línea 58+)

```python
@staticmethod
def handle_webhook(provider_name: str, payload, headers: dict) -> None:
    provider = get_provider(provider_name)
    result = provider.handle_webhook(payload, headers)
    
    if not result.external_id:
        return
    
    # Busca el pago por ID externo
    payment = Payment.query.filter_by(external_id=result.external_id).first()
    if not payment:
        return
    
    # Actualiza estado
    payment.status = result.status
    payment.metadata_json = result.raw_response or {}
    
    if result.status == "completed":
        payment.paid_at = datetime.now(timezone.utc)
        payment.order.status = Order.Status.CONFIRMED
    elif result.status == "failed":
        payment.order.status = Order.Status.CANCELLED
    
    db.session.commit()
```

**Archivo**: `backend/app/payments/providers/stripe_provider.py` (línea 91+)

```python
def handle_webhook(self, payload: bytes, headers: dict) -> PaymentResult:
    sig_header = headers.get("Stripe-Signature", "")
    
    # Valida la firma de Stripe
    event = stripe.Webhook.construct_event(
        payload, sig_header, self.webhook_secret
    )
    
    event_type = event.get("type", "")
    obj = event.get("data", {}).get("object", {})
    external_id = obj.get("id", "")
    
    status_map = {
        "checkout.session.completed": "completed",
        "checkout.session.async_payment_failed": "failed",
        "checkout.session.expired": "failed",
    }
    
    return PaymentResult(
        success=True,
        external_id=external_id,
        status=status_map.get(event_type, "pending"),
        raw_response=event,
    )
```

### 10. Evento de dominio (opcional)

Cuando la orden cambia a `CONFIRMED`, se emite un evento:

**Archivo**: `backend/app/orders/services.py` (evento emitido)

```python
emit(OrderStatusChangedEvent(
    order_id=order.id,
    user_id=order.user_id,
    order_number=order.order_number,
    old_status="pending",
    new_status="confirmed",
))
```

Los listeners pueden enviar emails, notificaciones, etc.

## Resumen de Endpoints

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/checkout/` | Crear sesión de checkout |
| GET | `/checkout/` | Obtener checkout activo |
| PUT | `/checkout/` | Actualizar opciones de checkout |
| POST | `/checkout/complete` | Finalizar checkout y crear orden |
| POST | `/payments/` | Crear pago con proveedor |
| GET | `/payments/order/<order_id>` | Obtener pago de una orden |
| POST | `/payments/webhooks/<provider>` | Recibir webhooks del proveedor |

## Estados del Pago

```
     ┌──────────┐
     │  pending │
     └────┬─────┘
          │
    ┌─────┴─────┐
    ▼           ▼
┌───────┐  ┌────────┐
│completed│  │ failed │
└────┬────┘  └────────┘
     │
     ▼
┌─────────┐
│refunded │
└─────────┘
```
