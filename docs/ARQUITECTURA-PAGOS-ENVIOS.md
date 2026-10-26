# Pagos y envíos reales: propuesta de arquitectura

**Estado (26/10/2026):**
- ✅ **Fase 0** (errores de cobro y webhooks), **fase 1** (conexiones con credenciales cifradas) y **fase 2** (motor de envíos con cotización) **implementadas**.
- ⏳ Mercado Pago, Andreani y Correo Argentino reales necesitan credenciales para probarse contra sus APIs.

Ver la [sección 11](#11-decisiones-tomadas-y-lo-implementado).

> **Nota:** las secciones 1 a 10 son la propuesta original. La estructura de código vigente está en la sección 11. Lo más importante que cambió: **pagos y envíos son dominios independientes**, ya no comparten un módulo de "integraciones".

**Objetivo:** conectar medios de pago (Mercado Pago, Stripe, transferencia…) y empresas de envío (Andreani, Correo Argentino…) reales, cada uno con sus credenciales y su configuración, sin romper el checkout que ya funciona. Además, que el cliente vea el **costo de envío real** antes de comprar.

---

## 1. Cómo está hoy

### Lo que sirve y se mantiene
- **Pagos:** ya existe una interfaz común `PaymentProvider` con un registro de proveedores (`payments/providers/`). Stripe está integrado: redirige a Stripe Checkout y el webhook verifica la firma.
- **Envíos:** ya existe una interfaz `ShippingAdapter` con adaptadores para OCA, Andreani y Correo Argentino (`shipping/adapters/`), y el modelo `Shipment` con su número de seguimiento.
- **Checkout:** el cálculo de totales está centralizado en un solo lugar (`CheckoutService._recalculate`). Ese es el punto donde se enchufa todo lo nuevo.

### Lo que es de mentira
| Área | Situación |
|---|---|
| Andreani, Correo, OCA | Devuelven **precios fijos inventados** (ej.: Andreani siempre $1.800). No llaman a ninguna API. |
| Mercado Pago | Clase vacía (todos los métodos son `TODO`). |
| Costo de envío en el checkout | Sale de `ShippingMethod.base_cost` (un número fijo cargado en el admin), con envío gratis por umbral. **No usa peso, destino ni empresa.** |
| Credenciales | Son globales, por variable de entorno (`STRIPE_SECRET_KEY`…). No hay forma de configurar cuentas por medio de pago ni sandbox/producción. El campo `config` de los métodos existe pero no se usa. |
| Transferencia / efectivo | Aparecen como opción, pero no hay flujo: no se muestran CBU ni instrucciones y el admin no tiene cómo marcar el pago como recibido. |
| Frontend | El checkout tiene escrito a mano `if (provider === "stripe")`. Un proveedor nuevo obliga a tocar la pantalla. |

### 🐞 Errores encontrados (conviene arreglarlos ya)
1. **Stripe cobra un monto distinto al del pedido.** Arma el cobro con *precio × cantidad* de cada producto, así que **ignora el envío, el IVA, los recargos y las promociones**. Con un 3x2, el cliente paga el producto gratis; el envío y el IVA nunca se cobran.
2. **El webhook no verifica el monto** pagado contra el total del pedido, y no es idempotente: si el mismo aviso llega dos veces, se procesa dos veces.
3. **Un pago fallido cancela el pedido sin liberar el stock**, que queda reservado para siempre.
4. **Las zonas de envío que se configuran en el admin no se aplican:** se guardan, pero el cálculo del costo nunca las lee.
5. **No hay datos para cotizar de verdad:**
   - los productos tienen peso, pero no medidas (las empresas cobran por peso volumétrico);
   - las tiendas tienen la dirección como texto libre, sin código postal ni provincia, y sin eso no hay origen para cotizar.

---

## 2. Principios

1. **Separar tres cosas que hoy están mezcladas:**

   | Concepto | Qué es | Ejemplo |
   |---|---|---|
   | **Proveedor** (código) | La integración: sabe hablar con una API. | `MercadoPagoProvider`, `AndreaniProvider` |
   | **Conexión** (datos) | Una cuenta concreta del proveedor: credenciales, entorno (sandbox/producción) y configuración. | "Mercado Pago – cuenta PetShop – producción" |
   | **Método** (lo que ve el cliente) | Nombre, orden, recargo, montos mínimo y máximo, cuotas, reglas. Apunta a una conexión. | "Tarjeta de crédito en cuotas", "Andreani a domicilio", "Retiro en sucursal Correo" |

   Así, dos métodos pueden usar la misma conexión (Andreani a domicilio y a sucursal). Y para cambiar de cuenta, o pasar de sandbox a producción, alcanza con tocar la conexión, sin tocar código ni métodos.

2. **Cada proveedor declara qué configuración necesita** (campos, cuáles son secretos, cuáles obligatorios) y **qué sabe hacer** (cotizar, sucursales, etiquetas, seguimiento, reembolsos, cuotas). El admin arma el formulario solo, a partir de esa declaración. Sumar un proveedor nuevo **no requiere tocar pantallas**.
3. **El checkout no conoce proveedores.** Solo habla con dos servicios intermedios, `ShippingService` y `PaymentService`. Lo que hoy funciona sigue andando mientras se agregan integraciones atrás.
4. **Los secretos nunca salen del backend.**
   - Se guardan cifrados.
   - La API nunca los devuelve: el admin ve `••••3f9a`.
   - Cada cambio queda registrado (quién y cuándo).
5. **Si una empresa de envío no responde, no se cae el checkout.** Se le da un tiempo máximo de respuesta (3–5 s) y se guardan las cotizaciones en caché. Si falla, se usa la tarifa de respaldo de ese método o se oculta esa opción.
6. **La plata se maneja con exactitud:**
   - se cobra **exactamente** `order.total`;
   - el resultado del pago se confirma **consultando al proveedor**, no creyendo lo que dice el aviso;
   - el sistema verifica monto y moneda;
   - cada cambio de estado se aplica una sola vez, aunque el aviso llegue repetido.
7. **Nunca tocamos datos de tarjeta.** El pago siempre se hace en la página del proveedor o en sus campos embebidos. Eso nos deja fuera del alcance de PCI.

---

## 3. Modelo de datos propuesto

```
IntegrationAccount (conexión)
 ├─< PaymentMethod   (account_id)
 └─< ShippingMethod  (account_id) ─< ShippingRate (tarifas propias / respaldo)

Order ──1 Payment ─< PaymentEvent        (cada aviso recibido, para auditoría e idempotencia)
      ─< Shipment ─< ShipmentEvent       (uno por tienda de origen; ver decisión 1)
```

### `integration_accounts` (nueva)
| Campo | Notas |
|---|---|
| `kind` | `payment` / `shipping` |
| `provider` | `mercadopago`, `stripe`, `manual`, `andreani`, `correo_argentino`, `table_rate`, `store_pickup`… |
| `name` | "Mercado Pago PetShop" |
| `environment` | `sandbox` / `production` |
| `credentials_encrypted` | Access token, usuario y clave de la API, etc. Cifrado con una clave maestra (`APP_ENCRYPTION_KEY`, en Secrets Manager). Nunca se devuelve. |
| `settings` | Configuración **no** secreta: número de contrato, código de cliente, sucursal de origen, CBU/alias para transferencias… |
| `is_active`, `last_check_at`, `last_check_ok`, `last_error` | Resultado de "Probar conexión". |

### `payment_methods` (se amplía)
Se agrega `account_id`. Todo lo actual se mantiene: código, nombre, recargo, mínimo y máximo, cuotas, orden. Los métodos que ya existen se migran a una conexión `manual` o `stripe`, así el checkout sigue igual.

### `shipping_methods` (se amplía)
| Campo nuevo | Notas |
|---|---|
| `account_id` | Conexión con la empresa de envío, o con un proveedor interno (tarifa propia o retiro). |
| `pricing_mode` | `carrier_quote` (se cotiza con la empresa), `table` (tarifa propia por zona y peso), `flat` (precio fijo), `pickup` (retiro, $0). |
| `delivery_type` | `home` (domicilio) / `branch` (retiro en sucursal del correo) / `store` (retiro en la tienda). |
| `service_code` | El servicio dentro de la empresa (por ej. el contrato de Andreani para domicilio o para sucursal). |
| `markup_percent`, `markup_fixed`, `round_to` | Margen sobre la cotización y redondeo (por ej. a los $100). |
| `fallback_rate_id` | Tarifa de respaldo si la API no responde. |

`shipping_rates` (nueva) reemplaza el JSON `zones` actual y **esta vez sí se aplica**: provincia o rango de códigos postales, peso desde/hasta y precio.

### Datos para cotizar
- **Productos:** se agregan largo, ancho y alto (cm) a cada variante, con valores por defecto por categoría para no tener que cargarlos todos de entrada. El peso ya existe.
- **Tiendas:** dirección estructurada (calle, número, código postal, localidad, provincia). Es el **origen** de los envíos.
- **Checkout:** se guarda la cotización elegida tal como se le mostró al cliente (empresa, servicio, precio, plazo, sucursal elegida y vencimiento), así el precio no cambia entre que la ve y paga.

---

## 4. Interfaces

### Envíos
```python
class ShippingProvider(ABC):
    key: str                       # "andreani"
    config_schema: list[Field]     # campos que pide el admin (secretos marcados)
    capabilities: set[str]         # {"quote", "branches", "label", "tracking", "cancel"}

    def __init__(self, account: IntegrationAccount): ...   # credenciales ya descifradas

    def test_connection(self) -> CheckResult: ...
    def quote(self, req: QuoteRequest) -> list[Quote]: ...          # paquetes, origen, destino, servicio
    def branches(self, zip_code: str) -> list[Branch]: ...          # sucursales para "retiro en sucursal"
    def create_shipment(self, req: ShipmentRequest) -> ShipmentResult: ...   # etiqueta y número de seguimiento
    def label(self, shipment: Shipment) -> bytes: ...               # PDF
    def track(self, shipment: Shipment) -> list[TrackingEvent]: ...
    def cancel(self, shipment: Shipment) -> bool: ...
```
Los proveedores "internos" (`table_rate`, `flat`, `store_pickup`) implementan la misma interfaz y calculan sin salir a internet. Así **todos** los métodos se tratan igual.

### Pagos
```python
class PaymentProvider(ABC):
    key: str
    config_schema: list[Field]
    capabilities: set[str]         # {"redirect", "embedded", "refund", "installments", "webhook"}

    def test_connection(self) -> CheckResult: ...
    def start(self, order: Order, urls: ReturnUrls, idempotency_key: str) -> PaymentAction: ...
    def fetch(self, external_id: str) -> PaymentStatus: ...         # estado real consultado al proveedor
    def parse_webhook(self, body: bytes, headers: dict) -> WebhookEvent: ...   # valida firma
    def refund(self, payment: Payment, amount: Decimal | None) -> RefundResult: ...
```
`start` devuelve **qué tiene que hacer la pantalla**, sin que el frontend sepa de qué proveedor se trata:

| `PaymentAction.type` | El frontend… | Ejemplos |
|---|---|---|
| `redirect` | redirige a `url` | Mercado Pago Checkout Pro, Stripe Checkout |
| `embedded` | monta el formulario del proveedor con `client_data` | Mercado Pago Bricks, Stripe Elements (más adelante) |
| `instructions` | muestra los datos para pagar | Transferencia (CBU/alias, titular, plazo) |
| `none` | no hace nada: se paga al retirar | Efectivo en la tienda |

Los estados del pago se normalizan a `pending`, `approved`, `rejected`, `refunded` y `expired`, venga de donde venga.

---

## 5. Flujos

### 5.1 Cotizar el envío (lo que pide el frontend)
```
Producto / Carrito / Checkout
   │  POST /api/v1/shipping/quote  { zip | address_id, items | "cart" }
   ▼
ShippingService.quote()
   1. Arma los paquetes: peso real vs. volumétrico, agrupados por tienda de origen
   2. Para cada método activo que cubre ese destino:
        - tarifa propia / fijo / retiro → se calcula en el momento
        - empresa de envío → consulta su API (en paralelo, tiempo máximo 4 s, caché 30 min)
   3. Aplica margen, redondeo, envío gratis por umbral y promociones de envío
   4. Devuelve las opciones: precio, plazo, a domicilio o a sucursal, y un quote_token firmado (vence en 30 min)
```
- **Ficha de producto:** "Calculá el envío" con el código postal, que se recuerda para la próxima. Muestra desde cuánto sale y en cuántos días llega.
- **Carrito:** estimación con el mismo código postal.
- **Checkout:** cuando se elige la dirección se cotiza con precios reales. Si la opción es "retiro en sucursal", aparece una lista o mapa de sucursales.
- El checkout guarda el **quote_token**, no un precio que mande el navegador, así el precio **no se puede adulterar**. Al confirmar, si la cotización venció, se vuelve a cotizar y, si el precio cambió, se avisa.

### 5.2 Cobrar
```
Confirmar compra → Order (pendiente de pago, stock reservado)
   → PaymentService.start(order) → PaymentAction (redirect / instructions / …)
   → el cliente paga en el proveedor
   → webhook /payments/webhooks/<conexión>
        1. valida la firma
        2. guarda el aviso en PaymentEvent (si ya se procesó, lo ignora)
        3. consulta el estado real al proveedor (fetch), sin creerle al aviso
        4. verifica monto y moneda contra order.total
        5. aprobado → pedido confirmado, se descuenta el stock, email
           rechazado o vencido → pedido cancelado y **stock liberado**
```
Además corren dos tareas programadas:
- **Pedidos impagos:** se cancelan después de N horas (24 h para tarjeta, 72 h para transferencia, configurable) y liberan el stock.
- **Conciliación:** cada 15 minutos consulta los pagos que siguen pendientes, por si se perdió algún aviso.

**Transferencia:** el cliente ve CBU, alias e importe exacto. En el admin, el pedido aparece como "esperando transferencia" con un botón **Marcar como pagado** que queda registrado. Más adelante se podría conciliar automáticamente con el banco o con Mercado Pago.

### 5.3 Despachar
Cuando un pedido se paga, se crean los envíos (uno por tienda de origen):
- **Automático o manual:** a elegir por método (decisión 6).
- **Admin o vendedor:** botón "Generar etiqueta" (PDF), número de seguimiento y "Marcar despachado".
- **Seguimiento:** por aviso de la empresa (si lo ofrece) o consultando cada X horas. El cliente ve la línea de tiempo en su pedido y recibe un email en cada cambio importante.

---

## 6. Proveedores para Argentina

> Todos requieren **cuenta o contrato comercial** para obtener credenciales, y los detalles exactos de cada API se confirman con su documentación cuando las tengamos.

| Proveedor | Tipo | Qué pide | Primera versión |
|---|---|---|---|
| **Mercado Pago** | Pago | Public key y access token (de prueba y de producción), clave secreta de webhooks | **Checkout Pro** (redirección): tarjetas, cuotas, dinero en cuenta y efectivo (Rapipago/Pago Fácil). Reembolsos. Después, **Bricks** para pagar sin salir del sitio. |
| **Stripe** | Pago | Secret key y clave del webhook | Ya está. **No abre cuentas a comercios radicados en Argentina:** solo sirve si hay una empresa en el exterior o para cobrar en USD. Propuesta: dejarlo como opcional. |
| **Transferencia / efectivo** | Pago (manual) | CBU, alias, titular, CUIT, plazo para pagar | Instrucciones más confirmación desde el admin. |
| **Andreani** | Envío | Contrato comercial: usuario y contraseña de la API más número de contrato por servicio (domicilio / sucursal) | Cotizar, sucursales, crear envío con etiqueta, seguimiento. |
| **Correo Argentino** | Envío | Cuenta de cliente corporativo (API MiCorreo): usuario, contraseña e ID de cliente | Cotizar a domicilio y a sucursal, sucursales, importar envío con etiqueta, seguimiento. |
| **OCA** | Envío | Contrato e-Pak (CUIT, operativa) | Ya tiene adaptador vacío. Opcional. |
| **Tarifa propia** | Envío (interno) | Tabla de zona y peso | Moto o mensajería propia en CABA/GBA, o respaldo. |
| **Retiro en tienda** | Envío (interno) | Dirección de la tienda (ya existe la ubicación con mapa) | $0, "listo para retirar" con aviso por email. |

**Alternativa a evaluar:** un **agregador de envíos**, una sola API que ya integra Andreani, Correo, OCA y otras. Ahorra integrar cada empresa por separado y negociar cada contrato, a cambio de una comisión por envío. Con la arquitectura propuesta sería **un proveedor más**, así que no hay que decidirlo ahora.

---

## 7. Seguridad

- **Credenciales:**
  - cifradas en la base;
  - clave maestra fuera de la base (Secrets Manager);
  - la API nunca las devuelve;
  - "Probar conexión" no muestra el secreto;
  - cada cambio queda registrado.
- **Entornos:**
  - cada conexión es **sandbox** o **producción**;
  - un badge visible en el admin;
  - el sistema impide usar una conexión sandbox en un pedido real de producción.
- **Webhooks:**
  - firma obligatoria;
  - URL con un identificador de conexión no adivinable;
  - el estado real se consulta a la API;
  - idempotencia;
  - verificación de monto y moneda.
- **Cotizaciones:**
  - el endpoint tiene límite de pedidos por IP, porque las APIs de las empresas pueden tener costo o cupo;
  - caché;
  - quote_token firmado, así el precio no viaja desde el navegador.
- **Tarjetas:** nunca pasan por nuestro servidor (redirección o campos del proveedor).

---

## 8. Cambios en pantallas

**Cliente**
- **Producto y carrito:** "Calculá el envío" con el código postal.
- **Checkout:**
  - opciones de envío con precio y plazo **reales** después de elegir la dirección;
  - elección de sucursal;
  - el pago muestra lo que corresponda (redirigir, instrucciones…) sin código por proveedor.
- **Detalle del pedido:** estado del pago, instrucciones de transferencia mientras no se pague, seguimiento del envío.

**Admin**
- **Integraciones** (sección nueva):
  - alta de conexiones con un formulario armado según el proveedor;
  - "Probar conexión";
  - sandbox o producción;
  - estado (última prueba, último error).
- **Medios de pago / métodos de envío:** elegir la conexión, el modo de precio, el margen y la tarifa de respaldo. Editor de tarifas por zona y peso, que reemplaza a las "zonas" actuales.
- **Productos:** medidas del paquete.
- **Tiendas:** dirección de origen completa.
- **Pedidos:**
  - "Marcar como pagado" para transferencias;
  - "Generar etiqueta";
  - seguimiento;
  - reembolso total o parcial.

---

## 9. Plan por fases

Cada fase se publica sola y **no rompe la anterior**. Los tiempos son estimados.

| Fase | Alcance | Estimado |
|---|---|---|
| **0. Errores** | Stripe cobra exactamente `order.total`; el webhook verifica monto, es idempotente y libera stock si falla; las zonas de envío se aplican o se ocultan; se quita `"stripe"` escrito a mano en el checkout. | 1 día |
| **1. Base** | Conexiones con credenciales cifradas, configuración declarada por proveedor, página **Integraciones**, proveedores que reciben su conexión, `PaymentAction`, flujo completo de transferencia, vencimiento de pedidos impagos. Se migran los métodos actuales sin cambios visibles. | 4–5 días |
| **2. Motor de envíos** | Medidas de productos, origen por tienda, paquetes, tarifa propia, fijo y retiro, endpoint de cotización con caché y quote_token, calculadora en producto, carrito y checkout. | 4–5 días |
| **3. Mercado Pago** | Checkout Pro en sandbox de punta a punta: avisos, conciliación, reembolsos, cuotas. Después, a producción. | 3–4 días |
| **4. Andreani** | Cotizar, sucursales, etiqueta, seguimiento. Requiere credenciales del contrato. | 4–5 días |
| **5. Correo Argentino** | Lo mismo con MiCorreo. | 3–4 días |
| **6. Postventa** | Envíos automáticos al pagarse, etiquetas en el admin y el panel del vendedor, emails de seguimiento, reembolsos desde el admin. | 3–4 días |

Las fases 0, 1 y 2 se pueden hacer **sin credenciales de nadie**. Las fases 3 a 5 necesitan, como mínimo, cuentas sandbox.

---

## 10. Decisiones abiertas

1. **¿Quién despacha?** Es un marketplace con varias tiendas:
   - **(A)** cada tienda despacha desde su dirección y un carrito con productos de 2 tiendas genera 2 envíos (y 2 costos);
   - **(B)** hay un depósito central y todo sale de ahí (un solo envío).
   
   Cambia cómo se cotiza y cómo se muestra el costo.
2. **¿Qué cuentas hay?** Mercado Pago (¿cuenta vendedor?), Andreani (¿contrato?), Correo Argentino (¿cliente corporativo?). Sin credenciales se pueden hacer las fases 0 a 2.
3. **¿Cómo se fija el precio del envío?** Cotización real de la empresa (con o sin margen), tarifa propia por zona, o una mezcla.
4. **¿Retiro en sucursal del correo y retiro en tienda?** Ambos son baratos de sumar con esta arquitectura.
5. **¿Las credenciales se cargan desde el admin** (cifradas en la base, cómodo para operar) **o solo por infraestructura** (Secrets Manager, más rígido)? Recomendación: desde el admin, cifradas.
6. **¿El envío se genera solo al pagarse o lo dispara el admin o vendedor?**
7. **¿Stripe se mantiene?** Solo tiene sentido si hay ventas al exterior o una empresa fuera de Argentina.

---

## 11. Decisiones tomadas y lo implementado

### Decisiones
1. **Despacho:** cada tienda despacha sus productos con los métodos que **ella** tiene habilitados. Ejemplo: la tienda 1 trabaja con Andreani y Correo, y la tienda 2 solo con Andreani; en el checkout, cada una muestra solo los suyos. A futuro todo saldrá de un depósito, y eso es **un cambio de configuración** (`SHIPPING_FULFILLMENT_MODE=warehouse`), no de código.
2. **Cuentas:** cada tienda puede tener uno o varios contratos propios, o usar los de la plataforma.
3. **Precio:** lo calcula la calculadora del método (la API de la empresa). Si no tiene, si no hay conexión o si la empresa no responde, se usa un **precio estimado configurable**, con recargos por zona.
4. **Retiro en sucursal del correo y retiro en la tienda:** sí.
5. **Credenciales:** se cargan desde el admin. Cada proveedor usa su propio tipo de autenticación (token, usuario y contraseña…) y su propio formato (JSON, XML…).

### Estructura: dos dominios independientes y una librería técnica

Pagos y envíos **no comparten nada de dominio**: cada uno tiene su modelo de cuentas, su registro, su clase base, sus endpoints y su pantalla de admin. Lo único común es una librería técnica en `app/shared/`, que no sabe nada de pagos ni de envíos.

```
app/shared/                      ← técnico, sin dominio
├── http/                        cliente HTTP para APIs de terceros
│   ├── auth.py                  BearerToken, BasicAuth, ApiKey, TokenLogin, OAuth2ClientCredentials
│   ├── codecs.py                JsonCodec, XmlCodec, SoapCodec, FormCodec
│   ├── client.py                ApiClient: timeouts, 1 reintento, renueva token ante 401, oculta secretos
│   └── errors.py                ApiError, ApiAuthError, ApiTimeout, ApiUnavailable
├── credentials.py               cifrado Fernet de credenciales + máscara ••••abcd
└── config_fields.py             ConfigField: campos declarados que arman el formulario del admin

app/shipping/                    ← dominio ENVÍOS
├── models.py                    Shipment, CarrierAccount (tabla carrier_accounts)
├── accounts.py                  CarrierAccountService (alta, edición, prueba, armado del Carrier)
├── admin_routes.py              /api/v1/admin/carriers/...
├── quotes.py                    motor de cotización (agrupa por tienda/depósito, caché, respaldo, tokens)
├── estimates.py                 precio estimado + zonas + cobertura
├── places.py                    provincias y códigos postales
└── carriers/
    ├── base.py                  Carrier + QuoteRequest, Quote, Branch, Package, Place
    ├── registry.py              @register_carrier, INSTALLED, catálogo
    ├── common.py                ayudas para leer respuestas (montos, XML anidado)
    ├── andreani/                config.py · client.py · mapper.py · carrier.py
    ├── correo_argentino/        config.py · client.py · mapper.py · carrier.py
    ├── oca/                     config.py · client.py · mapper.py · carrier.py
    ├── flat_rate/               carrier.py  (precio estimado)
    └── store_pickup/            carrier.py  (retiro en tienda)

app/payments/                    ← dominio PAGOS
├── models.py                    Payment, PaymentEvent, PaymentGatewayAccount (tabla payment_gateway_accounts)
├── accounts.py                  PaymentGatewayAccountService
├── admin_routes.py              /api/v1/admin/payment-gateways/...
├── services.py                  inicio del cobro y procesamiento de webhooks
└── gateways/
    ├── base.py                  PaymentGateway + PaymentResult, RefundResult
    ├── registry.py              @register_gateway, INSTALLED, get_gateway()
    ├── stripe/                  config.py · gateway.py
    └── mercadopago/             config.py · client.py · gateway.py
```

Dentro de cada paquete de proveedor:

| Archivo | Responsabilidad |
|---|---|
| `config.py` | Qué datos pide (usuario, clave, contrato…) y sus URLs de sandbox y producción. |
| `client.py` | **Cómo se autentica y en qué formato habla**: arma un `ApiClient` con su estrategia de auth y su codec. |
| `mapper.py` | Traduce entre nuestro modelo (`QuoteRequest`, `Quote`, `Branch`) y los JSON/XML del proveedor. |
| `carrier.py` / `gateway.py` | Qué sabe hacer (cotizar, sucursales, cobrar, reembolsar), usando client + mapper. |

Combinaciones actuales:

| Proveedor | Dominio | Autenticación | Formato |
|---|---|---|---|
| Andreani | envíos | `TokenLogin` (usuario y contraseña → header `x-authorization-token`) | `JsonCodec` |
| Correo Argentino | envíos | `TokenLogin` (usuario y contraseña → Bearer) | `JsonCodec` |
| OCA | envíos | sin token (CUIT por parámetro) | `XmlCodec` |
| Mercado Pago | pagos | `BearerToken` (access token) | `JsonCodec` |
| Stripe | pagos | SDK oficial de Stripe | — |

### Patrones de diseño

| Problema | Patrón | Dónde |
|---|---|---|
| Cada proveedor se autentica distinto | **Strategy** (`AuthStrategy`) | `shared/http/auth.py` |
| Cada proveedor habla un formato distinto | **Strategy** (`Codec`) | `shared/http/codecs.py` |
| Un cliente HTTP común con timeouts, reintentos y secretos ocultos | **Gateway** (`ApiClient` = transporte + auth + codec) | `shared/http/client.py` |
| Traducir nuestro modelo a la API de cada proveedor | **Adapter** (`Carrier` / `PaymentGateway`) + **Mapper** | `<dominio>/<proveedores>/<proveedor>/` |
| Sumar proveedores sin tocar el resto | **Registry** propio de cada dominio + configuración declarativa | `shipping/carriers/registry.py`, `payments/gateways/registry.py` |
| Hoy despacha cada tienda; mañana, un depósito | **Strategy** (`FulfillmentStrategy`) | `shipping/quotes.py` |
| Precio que no se pueda adulterar desde el navegador | **Token firmado** (vence a los 30 min) | `shipping/quotes.py` |

### Cómo sumar una empresa de envíos nueva

1. Crear el paquete `app/shipping/carriers/mi_correo/`:

```python
# config.py
CONFIG = [ConfigField("api_key", "API key", "secret", required=True),
          ConfigField("account", "N° de cuenta", required=True)]

# client.py — cómo se autentica y qué formato habla
def build_client(settings, secrets):
    return ApiClient("https://api.micorreo.com", ApiKey(secrets["api_key"]), XmlCodec(), name="mi_correo")

# mapper.py — nuestro modelo <-> su API
def quote_body(req): return {"Cotizacion": {"CP": req.destination.postal_code, ...}}
def quote_from(data): return Quote(price=money(data["Cotizacion"]["Total"]))

# carrier.py
@register_carrier
class MiCorreoCarrier(Carrier):
    key, label = "mi_correo", "Mi Correo"
    capabilities = frozenset({"quote"})
    config_schema = CONFIG

    def quote(self, req):
        return quote_from(build_client(self.settings, self.secrets).post("/cotizar", body=quote_body(req)).data)
```

2. Agregar `"mi_correo"` a `INSTALLED` en `shipping/carriers/registry.py`.

Con eso aparece en **Admin → Empresas de envío** con su formulario y se puede elegir en los métodos de envío. Si su API falla, el checkout usa el precio estimado. Una **pasarela de pago** nueva se suma igual, en `payments/gateways/` y su `INSTALLED`.

### Lo implementado

**Fase 0: errores**
- Stripe cobra exactamente el total del pedido.
- El webhook es idempotente (tabla `payment_events`), verifica monto y moneda, no deja que un aviso tardío deshaga un pago aprobado y, si el pago falla, **libera el stock**.
- El proveedor de pago lo decide el pedido, no el navegador.
- El pedido ahora guarda el medio de pago, el recargo y el detalle de envíos.

**Fase 1: conexiones**
- Tablas **separadas** `carrier_accounts` y `payment_gateway_accounts`: credenciales cifradas con Fernet (clave `CREDENTIALS_ENCRYPTION_KEY`, obligatoria en producción) y nunca devueltas (el admin ve `••••abcd`). Tienen entorno sandbox/producción, alcance plataforma o tienda, y "Probar conexión".
- **Medios de pago:** cada uno elige con qué cuenta de pasarela cobra.
- **Mercado Pago:** ya no simula un cobro. Responde "todavía no disponible" hasta la fase 3.
- **Envíos manuales:** los adaptadores viejos que inventaban números de seguimiento (`AND-xxxx`) se eliminaron. Por ahora el vendedor carga el número a mano.

**Fase 2: motor de envíos**
- Métodos con calculadora, conexión, tipo de entrega, margen, redondeo, envío gratis por monto y cobertura por zonas.
- Configuración por tienda: qué métodos usa y con qué contrato.
- Origen de despacho por tienda y medidas de producto.
- Endpoints `POST /shipping/quote` y `GET /shipping/branches`, con caché de 30 min.
- Checkout con una selección por tienda, validada contra el carrito y la dirección actuales; si la cotización venció y el precio cambió, se avisa antes de cobrar.
- Calculadora en la ficha de producto.
- **Las zonas de envío se aplican** (antes se guardaban y se ignoraban).

**Pruebas:** 31 tests nuevos sobre auth, formatos, reintentos, XXE, cifrado, cuentas de envío y de pago independientes, envíos por tienda, recargos, fallback, depósito, tokens adulterados, sucursales y webhooks. En total pasan 110.

### Pendiente
- **Probar Andreani, Correo Argentino y OCA con credenciales reales.** La implementación sigue su documentación pública y nunca se ejecutó contra sus APIs, así que es probable que haya que ajustar campos.
- **Mercado Pago** (fase 3): el paquete `payments/gateways/mercadopago/` ya tiene config y client; falta el `gateway.py` real (Checkout Pro, consulta de pagos, reembolsos y webhooks firmados).
- **Stripe sin cuenta:** si el medio de pago no tiene cuenta asignada, Stripe sigue leyendo sus claves de variables de entorno (modo legado).
- **Transferencia con instrucciones** (CBU/alias) y "Marcar como pagado" en el admin.
- **Etiquetas y seguimiento automáticos** (fase 6): con las capacidades `label` y `tracking` de cada carrier.
- **`return_url` del pago:** hoy la manda el navegador y conviene restringirla al dominio propio.
