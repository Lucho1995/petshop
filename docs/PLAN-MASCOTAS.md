# Plan: "Mis mascotas" en el perfil

**Objetivo:** que cada cliente tenga una ficha por cada animal a su cargo, con nombre, foto, datos básicos, vacunas e historial de visitas. Que esa ficha se conecte con los turnos veterinarios y con la tienda.

**Estado (25/10/2026):**
- ✅ **Etapa 1 (ficha básica) hecha.**
- ✅ **Etapa 1 bis (rol veterinario) hecha.**
- 🟡 **Etapa 2 (vacunas):** hecha la carga y la vista; falta el email de recordatorio.
- ⏳ Etapas 3 y 4 pendientes.

**Decisiones tomadas**
1. La historia clínica y las vacunas las carga **el veterinario a cargo**, con su propio usuario (rol `vet`).
2. El cliente **no** carga vacunas ni visitas. Solo ve lo que registra la clínica. Sí puede completar los datos de la ficha (alergias, condiciones, notas) para que los lea el veterinario.

---

## 1. Qué va a poder hacer cada uno

**Cliente**
- Tener **varias mascotas**: un listado de tarjetas con foto, nombre, especie y edad.
- Crear y editar la ficha: foto, nombre, especie, raza, sexo, fecha de nacimiento (o edad aproximada), peso, color, castrado/a, microchip, alergias, condiciones crónicas y notas.
- **Ver** (no cargar) las **vacunas y desparasitaciones** registradas por el veterinario, con la fecha de la próxima dosis.
- **Ver** el **historial de consultas** que registró el veterinario: motivo, diagnóstico, tratamiento y peso.
- **Ver** los **documentos** que adjunte la clínica: análisis, recetas, certificados.
- Recibir **recordatorios** de vacunas por vencer, con un botón directo a "Reservar turno".
- Al reservar un turno, **elegir la mascota** en lugar de tipear los datos otra vez.
- Archivar una mascota (por ejemplo, si falleció o se dio en adopción) sin perder el historial.

**Veterinario (nuevo rol `vet`)**
- Entra con su propio usuario a un **panel reducido**: su agenda del día y la semana, y la ficha de los pacientes que atiende.
- Al atender un turno, **registra la consulta**: motivo, diagnóstico, tratamiento, peso, vacunas aplicadas y adjuntos. Queda en el historial de la mascota, firmado con su nombre y matrícula.
- Solo ve las mascotas que tienen turnos con él.

**Admin**
- Ve las mascotas de cada cliente en *Usuarios → cliente* (✅ hecho, solo lectura).
- Vincula cada veterinario con su usuario y le da el rol `vet`.

---

## 2. Modelo de datos

```
User 1───N Pet 1───N PetVaccination
                 1───N PetVisit ───(0..1) Appointment
                 1───N PetDocument
Appointment N───(0..1) Pet          (nuevo campo pet_id, opcional)
```

### `pets`
| Campo | Tipo | Notas |
|---|---|---|
| id | uuid | |
| owner_id | FK users | índice |
| name | str(60) | obligatorio |
| species | str(20) | mismos valores que turnos: dog, cat, bird, fish, rabbit, rodent, reptile, other |
| breed | str(100) | opcional |
| sex | `male` / `female` / `unknown` | |
| birth_date | date | opcional |
| birth_date_estimated | bool | si el dueño puso "tiene unos 3 años" |
| weight_kg | decimal(5,2) | último peso conocido |
| color | str(60) | |
| neutered | bool | |
| microchip | str(30) | opcional |
| allergies / conditions / notes | text | |
| photo_key | str | clave en S3 **privado** (no URL pública) |
| status | `active` / `archived` / `deceased` | |
| created_at / updated_at | | |

### `pet_vaccinations`
Sirve para vacunas y desparasitaciones.

| Campo | Tipo | Notas |
|---|---|---|
| pet_id | FK | |
| kind | `vaccine` / `deworming_internal` / `deworming_external` | |
| name | str | sugerido según especie: Séxtuple, Antirrábica, Triple felina, etc. |
| applied_on | date | |
| next_due_on | date | opcional; dispara el recordatorio |
| batch | str | lote, opcional |
| veterinarian_id | FK | quien la aplicó |
| recorded_by | FK users | el veterinario que lo registró |
| document_id | FK, opcional | foto del sticker de la libreta |

### `pet_visits`
| Campo | Tipo | Notas |
|---|---|---|
| pet_id | FK | |
| appointment_id | FK, opcional, único | enlace al turno de nuestra clínica |
| visited_on | datetime | |
| veterinarian_id | FK | quien atendió |
| reason, diagnosis, treatment, notes | text | |
| weight_kg | decimal | alimenta el gráfico de peso |
| visible_to_owner | bool | la clínica puede dejar notas internas |

### `pet_documents`
`pet_id`, `title`, `s3_key`, `mime`, `size`, `uploaded_by`, `visit_id` (opcional).

### Cambio en `appointments`
Se agrega `pet_id` (nullable). Se **mantienen** las columnas actuales (`pet_name`, `pet_type`, …) como foto del momento, para que el historial no cambie si después se edita la ficha.

---

## 3. API

Todo bajo `/api/v1/pets`, con login obligatorio y **siempre filtrado por `owner_id`** del usuario logueado.

| Método | Ruta | Uso |
|---|---|---|
| GET / POST | `/pets` | listar / crear (límite: 20 mascotas activas por usuario) |
| GET / PUT / DELETE | `/pets/<id>` | ver / editar / archivar (no se borra si tiene historial de la clínica) |
| POST | `/pets/<id>/photo` | subir foto (multipart) |
| GET | `/pets/<id>/vaccinations` | ver (solo lectura) |
| GET | `/pets/<id>/visits` | ver historial (solo lectura) |
| GET | `/pets/<id>/documents` | ver documentos |
| GET | `/pets/<id>/documents/<doc>` | descarga, solo para el dueño o la clínica |
| GET | `/pets/reminders` | vacunas que vencen en los próximos 30 días (para el aviso del perfil) |

**Admin:**

| Método | Ruta | Uso |
|---|---|---|
| GET | `/admin/users/<id>/pets` | mascotas de un cliente |
| GET | `/admin/pets/<id>` | ficha completa, con notas internas |

**Veterinario** (rol `vet`; solo sus pacientes):

| Método | Ruta | Uso |
|---|---|---|
| GET | `/vet/agenda` | sus turnos del día / semana |
| GET | `/vet/pets/<id>` | ficha completa del paciente |
| POST | `/vet/appointments/<id>/visit` | registra la consulta, marca el turno como `completed` y opcionalmente las vacunas aplicadas |
| POST | `/vet/pets/<id>/vaccinations` | registrar una vacuna fuera de un turno |
| POST | `/vet/pets/<id>/documents` | adjuntar un documento |

---

## 4. Pantallas

**Cliente**
1. **Perfil:** nueva franja "Mis mascotas" con fotos circulares, "+ Agregar" y un aviso si hay vacunas por vencer.
2. **`/mis-mascotas`:** grilla de tarjetas (foto, nombre, especie, edad, próxima vacuna) y un filtro activas/archivadas.
3. **`/mis-mascotas/nueva`** y **`/mis-mascotas/:id/editar`:** formulario con recorte de foto y raza sugerida según la especie.
4. **`/mis-mascotas/:id`:** ficha con pestañas:
   - **Resumen:** datos, alergias en rojo, próximas vacunas y gráfico de peso.
   - **Vacunas:** línea de tiempo con estado (al día / por vencer / vencida).
   - **Visitas:** historial; las de la clínica tienen el sello "Verificado".
   - **Documentos:** grilla con vista previa.
   - Botones "Reservar turno para {nombre}" y "Productos para {especie}".
5. **Reservar turno:** el paso "Datos de la mascota" pasa a ser un selector de mis mascotas, con la opción "otra mascota" que la crea al vuelo.
6. **Menú de la cuenta:** link "Mis mascotas".

**Admin**
- **Usuarios → cliente:** pestaña "Mascotas".
- **Turnos → detalle:** bloque con la ficha resumida y un botón "Registrar consulta" (modal con diagnóstico, tratamiento, peso y vacunas).

---

## 5. Seguridad y privacidad

Son datos de salud y fotos personales, así que van más protegidos que el catálogo.

- **Bucket S3 privado** para fotos y documentos, separado del de productos. Los entrega **la API** después de verificar que quien pide es el dueño, el veterinario o un admin; nunca hay URL pública. ✅ Ya implementado para las fotos.
- **Se borran los metadatos EXIF** de las fotos al subirlas (con Pillow). Las fotos tomadas con el celular suelen traer la **ubicación GPS** de la casa.
- Se valida el contenido real del archivo (se reutiliza la validación actual de uploads) y se aceptan PDFs para documentos. Máximo 10 MB.
- Todas las consultas se filtran por `owner_id`. Los tests de acceso cruzado (usuario A pide la mascota de B → 404) son obligatorios.
- Las notas internas de la clínica (`visible_to_owner=false`) nunca salen en la API del cliente.
- Al dar de baja la cuenta, borrar o anonimizar las mascotas y sus archivos (Ley 25.326 de protección de datos personales).

---

## 6. Etapas

Las estimaciones son aproximadas, para una persona.

| Etapa | Alcance | Estimado |
|---|---|---|
| **1. Ficha básica** ✅ | Modelo `Pet`, CRUD, foto (S3 privado + EXIF), listado y ficha, franja en el perfil, selector de mascota al reservar turno, panel en admin, tests. | hecho |
| **1 bis. Rol veterinario** ✅ | Rol `vet`, vínculo usuario↔veterinario desde el admin, panel `/veterinario` (agenda, atendido/ausente, pacientes), acceso solo a pacientes con turno con él, corte inmediato al quitar el acceso. | hecho |
| **2. Vacunas** 🟡 | Hecho: `PetVaccination` cargadas por el veterinario (firmadas, solo editables por quien las cargó), vista de solo lectura para el dueño con estado al día / por vencer / vencida. Falta: catálogo sugerido por especie, línea de tiempo en la ficha, aviso de "por vencer" en el perfil, email de recordatorio 7 días antes (tarea de Celery beat). | 2–3 días |
| **3. Historial clínico** | `PetVisit` + `PetDocument`, "Registrar consulta" en el panel del veterinario, documentos privados, gráfico de peso. | 3–4 días |
| **4. Extras** | Carnet digital en PDF o con QR para mostrar en otra veterinaria, recomendaciones de productos por mascota en la home ("Para Toby"), compartir la mascota con otro miembro de la familia. | 2–4 días |

Cada etapa se puede publicar por separado. La **etapa 1** sola ya aporta valor, porque deja de haber que tipear los datos de la mascota en cada turno.

---

## 7. Lo que quedó hecho en la etapa 1

- **API** `/api/v1/pets`:
  - alta, edición, archivado y borrado (bloqueado si ya tuvo turnos);
  - foto privada;
  - turnos de cada mascota;
  - vista de admin.

  Todo filtrado por dueño, con tests de acceso cruzado.
- **Fotos:**
  - se re-codifican a WebP, se rotan según el EXIF y se achican a 1200 px como máximo;
  - **se borra el EXIF**, incluida la ubicación GPS;
  - se guardan en almacenamiento privado (S3 en producción, carpeta local en desarrollo) y la API solo las entrega al dueño o a un admin.
- **Turnos:**
  - al reservar se elige la mascota de una lista;
  - si es una nueva, se puede guardar en el momento;
  - el turno queda vinculado a la ficha, conservando una copia de los datos de ese día.
- **Pantallas:** `/mis-mascotas` (listado), `/mis-mascotas/nueva`, la ficha, la edición, la franja en el perfil, el link en el menú y el panel "Mascotas" en *Admin → Usuarios*.

## 8. Preguntas abiertas para las próximas etapas

1. **Recordatorios de vacunas:** ¿solo por email, o también WhatsApp o SMS más adelante?
2. **Mascotas compartidas** (por ejemplo, dos integrantes de la familia): la propuesta es dejarlo para la etapa 4.
3. **Rol veterinario:** hoy cada veterinario ve **solo los pacientes que tienen o tuvieron turno con él**. Si hace falta que vean a todos los de la clínica, es un cambio chico.
