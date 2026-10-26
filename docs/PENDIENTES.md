# Revisión general y pendientes

Revisión del 25/10/2026 sobre la rama `develop`. Primero lo que se **corrigió** en esta revisión, después el estado de **seguridad** y al final la lista de **pendientes** priorizada.

---

## 1. Corregido en esta revisión

| # | Problema | Impacto | Arreglo |
|---|---|---|---|
| 1 | **Promociones: se guardaba sola.** El panel de cupones estaba dentro del formulario de la promoción, así que cualquier clic ahí (cambiar de pestaña, crear cupón, activar) guardaba la promoción entera. Además, cada recarga de datos pisaba lo que estabas editando. | Cambios guardados sin querer, o perdidos. | Se guarda solo con **"Guardar cambios"**. Hay una barra de "cambios sin guardar" con *Descartar*, el navegador avisa si cerrás la pestaña y Enter ya no envía el formulario. |
| 2 | **Direcciones vacías hasta recargar** (perfil y checkout). Los datos quedaban en memoria sin estar asociados al usuario. | Después de un login o de cambiar de cuenta, se veían datos de la sesión anterior. | Al cambiar de usuario se descarta toda la información en memoria. |
| 3 | **Botón "Filtros" sin acción** en `/products`. | Botón roto. | Panel de filtros funcional (mascota, categoría, precio), chips de filtros activos y aviso de "sin resultados". |
| 4 | Carrito vacío: había un `<button>` dentro de un `<Link>`. | HTML inválido; los lectores de pantalla lo anunciaban dos veces. | Ahora es un link con estilo de botón. |
| 5 | **Seguridad, checkout:** se podía elegir una dirección de otro usuario (si se conocía su ID) o un método de envío/pago desactivado. | Ver la dirección de otra persona; elegir un envío más barato que ya no se ofrece. | La API valida dueño y estado al elegir y otra vez al confirmar. Con test automático. |
| 6 | **Límite de requests en producción** de 100/hora por IP para *toda* la API. | Un cliente que navega normal (cada página hace varias llamadas) o una oficina con IP compartida recibía errores 429 en minutos. | 3000/hora y 300/min por IP, configurable con `RATELIMIT_DEFAULT`. Login, registro y cupones siguen con sus límites estrictos. |
| 7 | **Deploy:** los secretos de Stripe figuraban como requeridos en el README, pero el pipeline nunca los pasaba al cluster. | Los pagos con tarjeta no iban a funcionar en producción. | `deploy.yml` y Helm ahora pasan los secretos de Stripe y SMTP. |
| 8 | **Helm, primer `install`:** el job de migraciones corre *antes* de crear el ConfigMap y el Secret de los que lee su configuración. | El primer deploy quedaba colgado. | El ConfigMap y el Secret se crean como hooks previos (weight −10). |
| 9 | **Helm, permisos de AWS:** los pods no tenían rol IAM. | Las subidas a S3 y la carga desde Secrets Manager fallaban en EKS. | ServiceAccount con anotación IRSA, más un `values-prod.yaml` para la configuración no secreta. |
| 10 | **Primer admin en producción:** la única forma era `seed.py`, que crea `admin@petshop.com / admin123` y datos falsos. | Admin con contraseña pública. | Nuevo comando `flask create-admin --email ...` (pide la contraseña oculta, mínimo 10 caracteres). `seed.py` se niega a correr con `FLASK_ENV=production`. |

### Verificación
- Tests del backend: **55 OK** (incluye el nuevo test de checkout).
- Frontend: `tsc`, `eslint` (sin errores) y `build` OK.
- Links: se cruzaron todos los `to=`, `href=` y `navigate()` contra las rutas definidas. **No quedan links rotos.**
- Botones: se buscaron botones sin `onClick` ni `type="submit"`. **Solo estaban los dos de arriba.**
- Comando `flask create-admin`: probado (crea el usuario, normaliza el email y rechaza contraseñas cortas). `seed.py` con `FLASK_ENV=production` se niega a correr.
- ⚠️ **El chart de Helm no se pudo renderizar en esta PC** (no hay `helm` ni `docker`). Antes del primer deploy, correr `helm lint helm/petshop` y `helm template t helm/petshop -f helm/petshop/values-prod.yaml`.

---

## 2. Seguridad: estado actual

### ✅ Bien resuelto
- **Sesión:** JWT en cookies httpOnly + SameSite=Lax + CSRF (double submit). En producción las cookies son `Secure`.
- **Secretos:** la app **no arranca** en producción si `SECRET_KEY`, `JWT_SECRET_KEY` o `RECAPTCHA_SECRET_KEY` faltan o tienen el valor por defecto.
- **Bots:** reCAPTCHA v3 en login y registro, más límites por IP.
- **Roles:** todos los endpoints de admin y vendedor verifican el rol (revisados uno por uno). Los públicos son solo de lectura de catálogo, veterinarios y reseñas.
- **Datos ajenos:** pedidos, direcciones, turnos, checkout y cupones personales se filtran siempre por el usuario logueado.
- **Uploads:** se valida el contenido real del archivo (magic bytes), con un máximo de 5 MB. Borrar archivos es solo para admin.
- **Webhook de Stripe:** con verificación de firma.
- **Headers:** CSP, `X-Frame-Options: DENY`, HSTS (Talisman) y ProxyFix para obtener la IP real detrás del balanceador.
- **XSS:** no se usa `dangerouslySetInnerHTML` ni `innerHTML`.
- **SQL injection:** todas las consultas pasan por SQLAlchemy, sin SQL armado a mano.
- **Promociones:** los canjes se registran con lock de fila, así que no se puede pasar el límite de usos con compras simultáneas.

### ⚠️ Riesgos conocidos (en pendientes)
- **Bloquear un usuario no lo saca al instante.** Su token de acceso sigue valiendo hasta 30 min (el refresh sí se corta). Lo mismo si se le quita el rol admin.
- **Sin verificación de email** al registrarse.
- **Sin "olvidé mi contraseña".**
- **Las imágenes de productos en S3 son URLs públicas**, y está bien que así sea. Las fotos de mascotas ya van a un almacenamiento **privado** y las entrega la API solo al dueño o a un admin.
- **Fuerza bruta de cupones vía checkout:** se cubre con el límite general por IP. Se podría bajar específicamente.

---

## 3. Pendientes

Prioridad: 🔴 antes de salir a producción · 🟠 importante · 🟢 mejora.

### Pagos y operación
> Propuesta completa en [ARQUITECTURA-PAGOS-ENVIOS.md](ARQUITECTURA-PAGOS-ENVIOS.md).

| Prio | Pendiente | Notas |
|---|---|---|
| ✅ | ~~Stripe cobraba un monto distinto al del pedido~~ | Corregido: cobra exactamente `order.total`. |
| ✅ | ~~Webhook sin verificación de monto ni idempotencia; un pago fallido no liberaba el stock~~ | Corregido. |
| ✅ | ~~Envíos con precios fijos; las zonas no se aplicaban~~ | Motor de envíos con calculadora por método, precio estimado de respaldo y zonas aplicadas. |
| 🔴 | **Probar Andreani, Correo Argentino y OCA con credenciales reales** | La integración nunca se ejecutó contra sus APIs. |
| 🔴 | **Mercado Pago** | Fase 3 de [ARQUITECTURA-PAGOS-ENVIOS.md](ARQUITECTURA-PAGOS-ENVIOS.md). |
| 🔴 | **Integrar MercadoPago** | El paquete `payments/gateways/mercadopago/` tiene config y cliente, pero no cobra todavía. Stripe no abre cuentas a comercios radicados en Argentina, así que para cobrar en pesos hace falta MercadoPago. Ver `docs/payments/03-mercadopago-setup.md`. |
| 🔴 | **Email real** (SMTP o Amazon SES) | Hoy `MAIL_BACKEND=console` solo escribe en el log. Afecta confirmaciones de pedido y recordatorios de turno. |
| 🟠 | Cancelar automáticamente pedidos impagos | Tarea programada (TODO en `orders/tasks.py`). Hoy el stock queda reservado indefinidamente. |
| 🟠 | Revisar pagos pendientes y procesar reembolsos | TODO en `payments/tasks.py`. |
| 🟢 | Notificaciones push | TODO en `notifications/tasks.py`. |

### Cuenta del cliente
| Prio | Pendiente | Notas |
|---|---|---|
| 🔴 | **"Olvidé mi contraseña"** | No existe ni en la API ni en la web. |
| 🟠 | **Cambiar contraseña** desde el perfil | La API ya existe (`PUT /auth/change-password`); falta la pantalla. |
| 🟠 | **Editar datos personales** (nombre, teléfono) | La API ya existe (`PUT /users/me`); falta la pantalla. |
| 🟠 | **Editar y borrar direcciones** desde el perfil | La API ya existe; hoy solo se pueden agregar. |
| 🟠 | Verificación de email | Evita cuentas falsas y mejora la entregabilidad de los emails. |
| 🟠 | Corte inmediato de sesión al bloquear un usuario | Lista de tokens revocados en Redis, o validar `is_active` en cada request. |
| 🟢 | Foto de perfil | La API de subida ya existe (`/uploads/avatar`). |

### Catálogo y admin
| Prio | Pendiente | Notas |
|---|---|---|
| 🔴 | **Crear productos desde el admin** | Hoy solo se editan. Los productos nuevos entran por seed o API. |
| 🟠 | **Subir imágenes** de producto y tienda desde el admin | La API ya existe (`/uploads/products`, `/uploads/stores`); hoy se pegan URLs. |
| 🟠 | Gestión de categorías en el admin | La API de alta existe; no hay pantalla. |
| 🟠 | Ajuste de stock desde el admin | La API existe (`PUT /inventory/<variant>`). |
| 🟢 | Unificar confirmaciones | *Métodos de envío* usa el `window.confirm` del navegador; el resto del admin usa el diálogo propio. |
| 🟢 | Avisar al salir de una promoción con cambios sin guardar navegando *dentro* de la app | Hoy se avisa solo al cerrar o recargar la pestaña (requiere migrar a `createBrowserRouter` para usar `useBlocker`). |

### Módulos con backend pero sin pantalla
| Prio | Módulo | API disponible |
|---|---|---|
| 🟠 | **Reseñas y puntaje** de productos | `POST /reviews`, `GET /reviews/product/<id>`, `/rating` |
| 🟠 | **Preguntas y respuestas** en el producto | `POST /questions`, `POST /questions/<id>/answer` |
| 🟢 | Chat comprador–vendedor | `/chat/conversations` |
| 🟢 | **Panel de vendedor** (alta de vendedor, su tienda y sus productos) | `/sellers/apply`, `/sellers/me`, `/stores/mine` |
| 🟢 | Seguimiento de envíos (OCA, Andreani, Correo Argentino) | `/shipping/quotes`, `/shipping/<id>/track` |

### Nuevo
| Prio | Pendiente | Notas |
|---|---|---|
| 🟠 | **Mis mascotas: historial de consultas y recordatorio de vacunas** (etapas 2 y 3) | Ya están la ficha, el panel veterinario y la carga de vacunas. Plan en [PLAN-MASCOTAS.md](PLAN-MASCOTAS.md). |
| 🟠 | **Deploy en AWS** | Instructivo en [DEPLOY-AWS.md](DEPLOY-AWS.md). |

### Calidad
| Prio | Pendiente | Notas |
|---|---|---|
| 🟠 | Tests del frontend | No hay. Sugerido: Vitest + Testing Library para checkout y promociones, y Playwright para el flujo de compra completo. |
| 🟢 | Warnings de `react-hooks/exhaustive-deps` | En `CheckoutPage` y `CartPage`. No rompen nada, pero conviene ordenarlos. |
| 🟢 | Migrar `Query.get()` (legacy de SQLAlchemy 2.0) | Aparece en varios servicios y tests. |
