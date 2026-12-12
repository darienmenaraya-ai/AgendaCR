# Inventario técnico para la revisión de seguridad

**Fecha de revisión:** 2026-12-03 · **Rama:** `security/hardening`
**Alcance:** inventario inicial S0.2. La presencia de un control en este documento no significa que ya haya sido auditado o aprobado.

## Rutas y páginas

| Ruta                                  | Función / datos de entrada observados                                                       |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| `/`                                   | Página de inicio pública.                                                                   |
| `/negocios`                           | Directorio público; consulta texto de búsqueda, orden y filtros mediante `searchParams`.    |
| `/[slug]`                             | Perfil público del negocio y formulario de reserva; recibe `slug` y parámetros de precarga. |
| `/iniciar-sesion`                     | Inicio de sesión con correo y contraseña mediante Better Auth.                              |
| `/registro`                           | Registro con nombre, correo y contraseña mediante Better Auth.                              |
| `/inicio`                             | Panel de cliente, profesional y propietario; muestra citas y controles según la sesión.     |
| `/favoritos`                          | Lista de negocios favoritos de la cuenta autenticada.                                       |
| `/invitaciones/[token]`               | Consulta y aceptación de invitación de equipo mediante token de URL.                        |
| `/manifest.webmanifest`               | Manifiesto de la PWA.                                                                       |
| `/_not-found`, límite global de error | Respuestas de error y ruta inexistente.                                                     |

## Route handlers y API

| Ruta y método                           | Entrada principal                                  |
| --------------------------------------- | -------------------------------------------------- |
| `/api/auth/[...all]` — GET, POST        | Endpoints manejados por Better Auth.               |
| `/api/availability` — GET               | `businessId`, `serviceId`, `date` en la query.     |
| `/api/appointments/calendar` — GET      | Intervalo de calendario y filtros de consulta.     |
| `/api/assistant` — POST                 | Mensajes del chat para el asistente.               |
| `/api/cron/appointment-reminders` — GET | Solicitud programada; valida autorización de cron. |

## Server Actions

- `src/features/appointments/actions.ts`: crear, cambiar estado, cancelar y reprogramar citas.
- `src/features/businesses/actions.ts`: crear y actualizar negocio; alternar favorito.
- `src/features/businesses/client-note-actions.ts`: actualizar nota privada de cliente.
- `src/features/businesses/review-actions.ts`: crear reseña verificada.
- `src/features/payments/actions.ts`: reportar y revisar pagos manuales SINPE Móvil.
- `src/features/promotions/actions.ts`: crear, cambiar estado y validar promociones.
- `src/features/services/actions.ts`: guardar servicio y cambiar su estado.
- `src/features/staff/actions.ts`: asignar servicios, invitar/revocar invitación y aceptar invitación.
- `src/features/time-off/actions.ts`: crear y borrar tiempo libre.
- `src/features/waitlist/actions.ts`: ingresar o cancelar entrada en lista de espera.
- `src/features/working-hours/actions.ts`: guardar horario semanal.

## Tablas y enums de Drizzle

Tablas declaradas en `src/db/schema.ts`: `user`, `session`, `account`, `verification`, `rate_limit`, `businesses`, `business_favorites`, `staff_invitations`, `services`, `promotions`, `staff`, `staff_services`, `working_hours`, `time_off`, `appointments`, `business_reviews`, `waitlist_entries`, `business_client_notes` y `payments`.

Enums: `appointment_status`, `payment_method`, `payment_status`, `waitlist_entry_status` y `promotion_discount_type`.

## Variables de entorno declaradas

El archivo de ejemplo `.env.example` declara `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `DATABASE_TEST_URL`, `DATABASE_DEMO_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET`, `APP_TIMEZONE`, `AI_API_KEY` y `AI_MODEL`. Los valores reales no se incluyen en este inventario.

Los usos que encontré están distribuidos entre `src/db/index.ts`, `src/lib/auth.ts`, `src/lib/rate-limit.ts`, `src/lib/email.ts`, el route handler de cron, el route handler de IA, las funciones de lista de espera y las páginas del perfil y del panel. No encontré un `src/lib/env.ts`; su revisión corresponde a S1.1.

## Servicios externos y automatizaciones

| Servicio        | Uso encontrado                                                                                                                                                                                                                                      | Estado de verificación                                                                                                                                            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Neon PostgreSQL | Persistencia mediante `@neondatabase/serverless` y Drizzle. Producción separa `agendacr_runtime` (app, DML sin privilegios administrativos) y `neondb_owner` (migraciones). Las conexiones locales verifican SSL y distinguen ramas de prueba/demo. | S7.2 validó rol runtime contra las 14 tablas de producción; S7.3 tiene pendiente aplicar el guard de transición de estados a producción al cierre de migraciones. |
| Resend          | Envío de correos transaccionales desde el servidor con `fetch` a `api.resend.com`.                                                                                                                                                                  | Código presente; entrega general a usuarios requiere un remitente/dominio que el proyecto no planea comprar.                                                      |
| OpenAI          | Asistente mediante AI SDK y `AI_API_KEY`, solo desde `/api/assistant`.                                                                                                                                                                              | Código presente; no se hará prueba que consuma créditos.                                                                                                          |
| Vercel Cron     | Ruta de recordatorios preparada para ejecución programada y verificación de autorización.                                                                                                                                                           | La configuración del panel solo se podrá comprobar al desplegar.                                                                                                  |
| Google Fonts    | Geist y Geist Mono se descargan durante el build mediante `next/font/google`.                                                                                                                                                                       | Build verificado con acceso de red.                                                                                                                               |
| WhatsApp        | Enlace externo `wa.me` construido desde el perfil público.                                                                                                                                                                                          | S5.2 garantiza que se construya únicamente desde un número costarricense normalizado y un host fijo.                                                              |
| GitHub Actions  | Workflow `.github/workflows/ci.yml` para comprobaciones del repositorio.                                                                                                                                                                            | Se revisarán permisos y acciones en S13.2/S14.2.                                                                                                                  |

No encontré integración de Sentry, analítica de terceros, inicio de sesión social, almacenamiento de objetos ni subida de archivos. La ausencia se basa en el código inventariado y puede cambiar si se agregan funcionalidades.

## Entradas de usuario identificadas

- Registro e inicio de sesión: correo, nombre y contraseña; manejados por Better Auth.
- Directorio y páginas públicas: búsqueda, orden, slug y parámetros de precarga.
- Reservas: negocio, servicio, profesional, fecha/hora, nota y código de promoción.
- Administración: datos del negocio, servicios y precios, horarios, tiempo libre, equipo, invitaciones y promociones.
- Cuenta de cliente: favoritos, cancelación/reprogramación, reseñas, lista de espera y notas asociadas a clientes desde el panel del negocio.
- Pagos manuales: importe y referencia SINPE; revisión y nota de rechazo por parte del negocio.
- Calendario: intervalo y filtros de eventos.
- Asistente: mensajes de texto.
- Cron e invitaciones: encabezado de autorización del cron y token de invitación en ruta.

Las acciones y rutas con entradas Zod visibles se ubican principalmente en `src/features/*/schemas.ts`, `src/features/appointments/calendar-schemas.ts`, `src/app/api/availability/route.ts`, `src/app/api/assistant/route.ts`, `src/app/negocios/page.tsx` y `src/app/[slug]/page.tsx`. S5.1 endureció los esquemas de entrada para rechazar campos desconocidos y centralizó la lectura de `FormData` y parámetros de consulta para rechazar valores repetidos. Better Auth conserva la validación de sus propios endpoints; los esquemas de la interfaz no sustituyen esa validación del proveedor.
