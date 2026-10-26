# PetShop: funcionalidades

Estado al 25/10/2026, rama `develop`. Describe lo que **está hecho y funcionando**. Lo que falta está en [PENDIENTES.md](PENDIENTES.md).

- **Tienda (cliente):** React 19 + Vite + Tailwind v4, en `/`.
- **Panel de administración:** en `/admin`. Solo usuarios con rol `admin`.
- **API:** Flask, en `/api/v1/...`.

---

## 1. Cuenta y sesión

| Función | Dónde | Detalle |
|---|---|---|
| Registro | `/register` | Nombre, apellido, email y contraseña. Protegido con reCAPTCHA v3 y límite de 5 intentos/min. |
| Ingreso | `/login` | Los admins entran directo a `/admin`. Los clientes vuelven a la página desde la que venían. |
| Sesión | — | Cookies httpOnly (el JS no puede leer el token) con protección CSRF. El acceso dura 30 min y se renueva solo; la sesión dura hasta 30 días. |
| Cerrar sesión | Menú de la cuenta | Borra las cookies. Al cambiar de usuario se descarta toda la información en memoria del anterior. |
| Rutas protegidas | — | Carrito, checkout, pedidos, perfil, cupones y turnos piden login y después vuelven a donde estabas. |

## 2. Catálogo

| Función | Dónde | Detalle |
|---|---|---|
| Home | `/home` | Diseño tipo "bento" con animaciones: destacados, accesos por mascota y por categoría, promoción de turnos veterinarios. |
| Listado de productos | `/products` | Paginado de a 20. **Filtros:** mascota, categoría, rango de precio y búsqueda. Los filtros activos se muestran como chips que se pueden quitar uno por uno. Si no hay resultados, se muestra un aviso. |
| Búsqueda | Barra superior | Busca por nombre y descripción. |
| Detalle de producto | `/products/:id` | Galería, variantes (tamaño o peso), stock y botón para agregar al carrito. |

## 3. Carrito, checkout y pedidos

| Función | Dónde | Detalle |
|---|---|---|
| Carrito | `/cart` | Cambiar cantidades, quitar productos y ver subtotal. |
| Checkout | `/checkout` | 1) Dirección: elegir una existente o cargar una nueva. 2) Método de envío. 3) Medio de pago. 4) Cupón. 5) Confirmar. |
| Totales | Checkout | Subtotal, una línea por cada promoción aplicada, envío, recargo del medio de pago e IVA 21%. El IVA y el recargo se calculan sobre el subtotal ya descontado. |
| Validaciones | API | La dirección tiene que ser del usuario. Los métodos de envío y de pago tienen que estar activos, y se vuelve a verificar al confirmar. |
| Envío por tienda | Checkout | Cada tienda despacha lo suyo y muestra **solo los métodos con los que trabaja**, con precio real si hay conexión con la empresa o estimado si no. Se marca "estimado" cuando corresponde. También hay retiro en tienda y retiro en sucursal del correo (con elección de sucursal). |
| Calculadora de envío | Ficha de producto | Código postal + provincia → opciones, precios y plazos. Se recuerda para la próxima. |
| Pago con tarjeta | Stripe Checkout | Redirige a Stripe y vuelve a `/payment-result`. El webhook verifica la firma. |
| Pago manual | Transferencia, efectivo, etc. | Se configuran en el admin, con un recargo opcional. |
| Gracias por tu compra | `/pedido-confirmado/:id` | Número de pedido, productos, totales y próximos pasos. |
| Mis pedidos | `/orders` y `/orders/:id` | Historial con estado y detalle. Se puede cancelar mientras está *pendiente* o *confirmado*. |
| Últimos pedidos | Perfil | Los últimos 10 pedidos con su estado y un acceso a "Ver todos". |

## 4. Promociones y cupones

### Lo que ve el cliente
- **Mis cupones** (`/mis-cupones`): cupones disponibles y usados/vencidos, botón "Copiar código", vencimiento y usos restantes. Debajo, las promociones automáticas vigentes.
- **Checkout:** las promociones automáticas se aplican solas. Si el cupón no sirve se explica el motivo (vencido, agotado, compra mínima, solo primera compra, etc.). Si el cupón no se combina con otra promoción, se aplica la de mayor descuento y se avisa.

### Lo que configura el admin (Marketing → Promociones y cupones)

**Tipos de descuento**

| Tipo | Ejemplo |
|---|---|
| Porcentaje | 10% OFF |
| Monto fijo | $5.000 OFF |
| Envío gratis | Envío sin cargo superando $60.000 |
| Llevá X, pagá Y | 3x2, 2x1, 4x3 |
| N-ésima unidad | 2da unidad al 50% |
| Por cantidad (escalones) | 3 u. → 5%, 6 u. → 10% |

**Alcance:** toda la tienda, categorías, productos, tipo de mascota o tiendas.

**Condiciones:** compra mínima, unidades mínimas, tope de descuento y solo primera compra.

**Uso:**
- La promoción puede ser automática o requerir cupón.
- "Combinable": las combinables se suman entre sí; entre las no combinables gana la que da más descuento.
- Se pueden fijar usos totales, usos por cliente, prioridad y vigencia.

**Cupones** (de una promoción):
- **Código:** un código único, visible o no en "Mis cupones".
- **Lote:** N códigos únicos con un prefijo.
- **Personal:** asignado a un cliente por su email.

Además se puede activar/desactivar o eliminar cada cupón. Un cupón que ya se usó no se elimina: se desactiva.

**Guardado:** los cambios se guardan **solo con el botón "Guardar cambios"**. Mientras haya cambios sin guardar aparece una barra con *Descartar* y *Guardar*, y el navegador avisa si cerrás la pestaña.

**Estadísticas:** usos y monto total descontado por promoción.

Ver también: [cómo se configuran](#como-configurar-una-promocion).

## 5. Turnos veterinarios

| Función | Dónde | Detalle |
|---|---|---|
| Veterinarios | `/turnos` | Listado con especialidad, foto y bio. |
| Reservar | `/turnos/:vetId` | Requiere login. Calendario con los horarios libres según la agenda y los francos del veterinario, más los datos del dueño y de la mascota. |
| Reglas | Configurables por variable de entorno | Ventana de reserva de 60 días, anticipación mínima de 2 h, cancelación hasta 4 h antes y un máximo de 3 turnos activos por usuario. |
| Mis turnos | `/mis-turnos` | Próximos y pasados. Se pueden cancelar o reprogramar. |
| Comprobante | `/mis-turnos/:id` | Código de reserva, datos completos e impresión. |
| Recordatorios | Celery beat | Cada 15 min envía por email el recordatorio de los turnos de las próximas 24 h. |

## 6. Mis mascotas

| Función | Dónde | Detalle |
|---|---|---|
| Listado | `/mis-mascotas` | Tarjetas con foto, especie, raza, edad y próximo turno. Pestaña aparte para archivadas y "en memoria". Hasta 20 activas por persona. |
| Alta y edición | `/mis-mascotas/nueva` y `/mis-mascotas/:id/editar` | Foto, nombre, especie, raza, sexo, fecha de nacimiento o edad aproximada, peso, color, castrado/a, microchip, alergias, condiciones y notas para el veterinario. Se guarda solo con el botón. |
| Ficha | `/mis-mascotas/:id` | Datos, alergias destacadas, turnos próximos y anteriores, "Reservar turno" con la mascota preseleccionada y "Productos para {nombre}". La sección de historia clínica y vacunas ya está, pero va a mostrar datos recién cuando el veterinario los registre (etapas 2 y 3). |
| Fotos privadas | — | Se guardan sin metadatos (se borra la ubicación GPS) y solo las ve el dueño o la clínica. |
| Archivar | Edición | Estados: *activa*, *archivada* o *en memoria*. No se puede borrar una ficha con turnos: se archiva. |
| Reservar turno | `/turnos/:vetId` | "¿Para quién es el turno?": se elige una mascota o "Otra", con la opción de guardarla en el momento. |
| Vacunas | Ficha | Vacunas y antiparasitarios cargados por el veterinario, con estado *al día / por vencer / vencida*. El dueño solo los ve. |
| Admin | *Usuarios → cliente* | Panel "Mascotas" del cliente, solo lectura. |

### Panel veterinario (`/veterinario`, rol `vet`)

| Función | Detalle |
|---|---|
| Acceso | El admin se lo da en *Veterinarios → profesional → Acceso al panel* (email + contraseña inicial), y lo puede quitar en el acto. Al loguearse, el veterinario entra directo al panel. |
| Agenda | Turnos de hoy y próximos (agrupados por día) y anteriores. Muestra la mascota, el dueño, el motivo y las alergias. Botones *Atendido* / *Ausente* una vez empezado el turno. |
| Pacientes | Solo los que tienen o tuvieron turno con él. Si el cliente cargó los datos a mano al reservar, *Crear ficha* la genera a nombre del cliente. |
| Libreta sanitaria | Registrar vacunas y antiparasitarios (internos y externos), con nombres sugeridos según la especie, lote, observaciones, próxima dosis con atajos (+1 mes, +3 meses, +6 meses, +1 año) y turno asociado. Cada registro queda firmado con su nombre y matrícula, y solo quien lo cargó lo puede corregir o borrar. |

## 7. Perfil

- Datos de la cuenta.
- **Mis mascotas:** fotos con acceso a cada ficha y "+ Agregar".
- **Mis direcciones:** ver y agregar.
- Últimos 10 pedidos.
- Accesos rápidos a pedidos, turnos y cupones.

## 8. Panel de administración (`/admin`)

| Sección | Qué permite |
|---|---|
| **Dashboard** | Ventas, pedidos, ticket promedio, gráficos y últimos pedidos. |
| **Pedidos** | Listado con filtros y cambio de estado. |
| **Productos** | Listado, edición, activar/desactivar y destacar. |
| **Tiendas** | Listado y edición de datos y ubicación con mapa. |
| **Vendedores** | Listado y aprobación. |
| **Promociones y cupones** | Ver la sección 4. |
| **Usuarios** | Listado, edición, activar/bloquear y direcciones de cada cliente. |
| **Turnos** | Agenda de todos los turnos, filtros, notas internas y cancelación por la clínica. |
| **Veterinarios** | CRUD completo, horarios semanales y francos. |
| **Empresas de envío** | Conexiones con Andreani, Correo Argentino y OCA: credenciales cifradas, sandbox/producción, de la plataforma o con contrato propio de una tienda, "Probar conexión". |
| **Pasarelas de pago** | Cuentas de Stripe y Mercado Pago, separadas de las de envío. Cada medio de pago elige con qué cuenta cobra. |
| **Medios de pago** | Alta, edición, recargo y orden. |
| **Métodos de envío** | Calculadora (Andreani, Correo Argentino, OCA, precio estimado, retiro en tienda), conexión, tipo de entrega, margen sobre la cotización, redondeo, envío gratis desde un monto, cobertura por zonas, plazos. |
| **Zonas de envío** | Recargo por provincia o código postal para cada método (se suma al precio estimado). |
| **Tiendas → envíos** | Origen de despacho (CP, provincia) y qué métodos usa cada tienda, con su contrato propio o el de la plataforma. |
| **Países** | Países y provincias habilitados. |

El panel tiene modo claro/oscuro, breadcrumbs y un diseño adaptado a celular.

## 9. Transversal

- **Accesibilidad:** link "Saltar al contenido", foco visible, labels en todos los campos, `aria-*` en pestañas y botones de ícono, y se respeta "reducir movimiento" del sistema operativo.
- **Mobile:** menú hamburguesa y tablas con scroll horizontal.
- **Títulos de pestaña** por página.
- **404** con accesos útiles.
- **Imágenes:** la API valida el contenido real del archivo (no solo la extensión), con un máximo de 5 MB, y las guarda en S3.

---

## Cómo configurar una promoción

1. Entrá a **Admin → Marketing → Promociones y cupones → Nueva promoción**.
2. Completá **Nombre**, **Tipo** y su valor. La vista previa de la derecha muestra cómo lo ve el cliente.
3. En **Alcance** elegí a qué productos aplica.
4. Completá las **Condiciones** (opcional) y la **Vigencia**.
5. Si querés que sea con código, marcá **Requiere cupón**.
6. Hacé clic en **Crear promoción**. Si marcaste "Requiere cupón", aparece el panel **Cupones** para generar los códigos.

### Ejemplos

| Quiero… | Configuración |
|---|---|
| 3x2 en juguetes | Tipo *Llevá X, pagá Y* (3 y 2). Alcance: categoría Juguetes. |
| Cupón de bienvenida 10% | *Porcentaje* 10. Marcar *Solo primera compra* y *Requiere cupón*. Código `BIENVENIDA10`. |
| Envío gratis desde $60.000 | *Envío gratis*. Compra mínima 60000. |
| Regalo para un cliente puntual | Cualquier tipo, con *Requiere cupón*. En Cupones, modo **Personal** con su email. |
