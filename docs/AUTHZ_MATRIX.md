# Mapa de autorización de AgendaCR

**Revisado:** 2026-12-04 · **Rama:** `security/hardening`

Este inventario describe los controles encontrados en el servidor. La presencia de un control no implica que ya se haya probado sistemáticamente contra IDOR; eso corresponde a S4.2–S4.5.

## Páginas y segmentos de ruta

| Ruta                                             | Acceso esperado                                 | Comprobación observada                                                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`, `/negocios`, `/{slug}`                      | Público                                         | Consultas limitadas a negocios/servicios públicos activos. `/{slug}` reconoce la sesión para impedir que un propietario o miembro reserve desde su propio perfil en la interfaz. |
| `/iniciar-sesion`, `/registro`                   | Público                                         | Autenticación y alta se delegan a Better Auth. Límites y validaciones se revisan en S3.                                                                                          |
| `/inicio`                                        | Usuario autenticado                             | Comprueba sesión en servidor; limita negocios a `ownerId = session.user.id`, personal a membresías activas del usuario y citas del cliente a `clientId = session.user.id`.       |
| `/favoritos`                                     | Usuario autenticado                             | Comprueba sesión y consulta favoritos con `businessFavorites.userId = session.user.id`.                                                                                          |
| `/invitaciones/{token}`                          | Token válido; aceptación además requiere sesión | Busca el hash del token; compara correo normalizado de la sesión con el correo invitado. La acción de aceptación repite la comprobación y consume la invitación en la base.      |
| `/manifest.webmanifest`, `/error`, `/_not-found` | Público                                         | Contenido estático o estado de error, sin datos privados.                                                                                                                        |

## Route handlers

| Ruta y método                         | Acceso esperado                                           | Comprobación observada                                                                                                                                                             |
| ------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/auth/{...all}` GET/POST         | Según endpoint Better Auth                                | Better Auth atiende las rutas; config de autenticación en `src/lib/auth.ts`. Requiere pruebas de rechazo por endpoint en S4.5.                                                     |
| `/api/availability` GET               | Público, limitado                                         | Zod para UUID/fecha, límite por IP y consulta de disponibilidad del negocio/servicio solicitado. Devuelve espacios y nombres profesionales como datos del perfil público.          |
| `/api/appointments/calendar` GET      | Propietario del negocio o profesional de su propia agenda | Requiere sesión. Propietario debe ser `ownerId` del negocio; profesional debe tener membresía activa que coincida con `staffId`, `businessId` y `userId`. Rango acotado a 62 días. |
| `/api/assistant` POST                 | Usuario autenticado, limitado                             | Requiere sesión; límites por usuario y globales; tamaño de cuerpo y esquema Zod. Solo consulta negocio, servicio y disponibilidad públicos, no crea reservas.                      |
| `/api/cron/appointment-reminders` GET | Solo tarea autorizada                                     | Verifica `CRON_SECRET` mediante `hasValidCronAuthorization`; sin configuración de correo responde 503.                                                                             |

### Revisión S4.4: rutas privilegiadas

- `/api/appointments/calendar` valida los parámetros con Zod, rechaza intervalos vacíos o mayores de 62 días y requiere una sesión antes de consultar citas.
- Si no se envía `staffId`, comprueba que el usuario sea propietario del negocio y consulta solo las citas de ese negocio. Si se envía `staffId`, exige una membresía activa que coincida con el profesional, negocio y usuario autenticado; la consulta limita los resultados a esa agenda.
- El calendario aplica un límite de 120 consultas por minuto por usuario y limita la respuesta a 5.000 eventos. No encontré un camino para consultar citas de otro negocio o la agenda de otro profesional.
- `/api/cron/appointment-reminders` exige el encabezado Bearer derivado de `CRON_SECRET`; la comparación del secreto usa `timingSafeEqual` y rechaza solicitudes si el secreto no está configurado.
- No encontré rutas de administración global ni un rol de administrador en este producto. La cobertura automatizada de respuestas de autorización y manipulación de IDs de estas rutas queda para S4.5.

## Server Actions

| Archivo y acciones exportadas                                                                                | Quién puede usarlas                                        | Comprobación en servidor                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appointments/actions.ts`: `createAppointmentAction`                                                         | Cliente autenticado sin relación de gestión con el negocio | Exige sesión; la persona cliente se toma de `session.user.id`; rechaza propietarios y profesionales activos del negocio desde el servidor; revalida servicio/horario/precio y limita solicitudes. |
| `appointments/actions.ts`: `updateAppointmentStatusAction`                                                   | Propietario o profesional                                  | Exige sesión; la actualización filtra por negocios propios o agendas de membresías activas del usuario y por estados permitidos.                                                                  |
| `appointments/actions.ts`: `cancelMyAppointmentAction`, `rescheduleMyAppointmentAction`                      | Cliente dueño de la cita                                   | Exige sesión y filtra por `appointment.clientId = session.user.id`; verifica estado, política del negocio y, al reprogramar, disponibilidad actual.                                               |
| `businesses/actions.ts`: `createBusinessAction`                                                              | Usuario autenticado                                        | Asigna `ownerId` y usuario inicial de personal desde la sesión; no acepta esos identificadores del formulario.                                                                                    |
| `businesses/actions.ts`: `updateBusinessAction`                                                              | Propietario del negocio                                    | Actualiza solo cuando coinciden el ID y `businesses.ownerId = session.user.id`.                                                                                                                   |
| `businesses/actions.ts`: `toggleBusinessFavoriteAction`                                                      | Usuario autenticado                                        | La fila de favorito siempre usa `session.user.id`; valida que el negocio exista y tenga servicios activos para agregar.                                                                           |
| `businesses/client-note-actions.ts`: `updateBusinessClientNoteAction`                                        | Propietario o personal activo del negocio                  | Exige sesión y pertenencia al negocio; confirma una cita previa del cliente en ese negocio; guarda `updatedBy` desde la sesión.                                                                   |
| `businesses/review-actions.ts`: `createBusinessReviewAction`                                                 | Cliente con cita completada                                | Exige sesión; la cita debe pertenecer a `session.user.id` y estar completada; unicidad de cita evita segunda reseña.                                                                              |
| `services/actions.ts`: `saveServiceAction`, `setServiceActiveAction`                                         | Propietario                                                | Helper `getOwnedBusiness` resuelve sesión y filtra por `ownerId`; consultas/mutaciones filtran el servicio por negocio propio.                                                                    |
| `working-hours/actions.ts`: `saveWeeklyScheduleAction`                                                       | Propietario o profesional de su propia agenda              | Exige sesión, valida que profesional pertenezca al negocio y, si no es propietario, que sea la membresía activa de esa misma persona.                                                             |
| `time-off/actions.ts`: `createTimeOffAction`, `deleteTimeOffAction`                                          | Propietario o profesional de su propia agenda              | Igual que horarios: negocio/profesional deben coincidir; el personal solo gestiona su propia ausencia.                                                                                            |
| `staff/actions.ts`: `updateStaffServiceAction`, `createStaffInvitationAction`, `revokeStaffInvitationAction` | Propietario                                                | Exige sesión y filtra las operaciones por `businesses.ownerId = session.user.id`.                                                                                                                 |
| `staff/actions.ts`: `acceptStaffInvitationAction`                                                            | Usuario invitado                                           | Exige sesión, correo de cuenta igual al invitado, token válido/no vencido; aceptación inserta la membresía y consume invitación atómicamente.                                                     |
| `payments/actions.ts`: `reportPaymentAction`                                                                 | Cliente dueño de la cita                                   | Exige sesión y filtra cita por `clientId`; el autor del reporte se obtiene de la sesión.                                                                                                          |
| `payments/actions.ts`: `reviewPaymentAction`                                                                 | Propietario o profesional asignado a la cita               | Exige sesión; subconsulta de autorización comprueba propietario del negocio o membresía activa del profesional asignado.                                                                          |
| `promotions/actions.ts`: `createPromotionAction`, `updatePromotionStatusAction`                              | Propietario                                                | Exige sesión y filtra negocio/promoción por `businesses.ownerId = session.user.id`.                                                                                                               |
| `promotions/actions.ts`: `validatePromotionAction`                                                           | Cliente autenticado                                        | Exige sesión, limita intentos y solo valida una promoción activa del negocio y servicio indicados; no modifica datos.                                                                             |
| `waitlist/actions.ts`: `joinWaitlistAction`                                                                  | Cliente autenticado                                        | Exige sesión; valida negocio, servicio activo y disponibilidad; el cliente guardado se toma de la sesión.                                                                                         |
| `waitlist/actions.ts`: `cancelWaitlistEntryAction`                                                           | Cliente dueño de la entrada                                | Exige sesión y actualiza solo entrada con `clientId = session.user.id` en estado `waiting`.                                                                                                       |

## Consultas servidor usadas por páginas

| Consulta                                                     | Acceso y aislamiento                                                                                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dashboard/queries.ts:getBusinessDashboardMetrics`           | Recibe el `ownerId` obtenido de la sesión en `/inicio`; la consulta une citas con negocios y filtra por `businesses.ownerId`. No confía en una lista de IDs elegidos por quien llama. |
| `availability/queries.ts:findAvailableSlotsForService`       | Consulta pública usada por directorio, perfil y API; comprueba negocio y servicio, y devuelve disponibilidad necesaria para reservar. No entrega citas de clientes.                   |
| Consultas de `/inicio`, `/favoritos`, `/negocios`, `/{slug}` | Las páginas filtran por usuario/negocio o seleccionan únicamente información pública. El detalle de aislamiento de consultas se probará en S4.2–S4.5.                                 |

## Hallazgos para los siguientes pasos

1. **Defensa en profundidad futura:** valorar una capa centralizada de acceso a datos, sin retirar los filtros por recurso de cada consulta.
2. **S4.3/S4.5:** agregar pruebas de aislamiento entre clientes, profesionales y negocios, incluyendo alteración de IDs.
3. **Reserva propia:** S4.2 añadió una comprobación de servidor en `createAppointmentAction` para rechazar propietarios y profesionales activos antes de consultar disponibilidad o crear la cita. La regla de decisión cuenta con pruebas unitarias; la cobertura de autorización integral continúa en S4.5.

## Límites de esta revisión

Este mapa es una inspección estática de las comprobaciones actuales; no demuestra todavía todos los rechazos HTTP/Server Action mediante pruebas. Tampoco certifica la política interna de cada endpoint de Better Auth; esos endpoints requieren cobertura específica en S4.5.

## Revisión S4.3: aislamiento de identificadores

- Las acciones de cliente limitan citas y pagos al `session.user.id`; reprogramación y cancelación también exigen que la cita siga activa y dentro de la política del negocio.
- Las acciones de propietario ligan cada cambio con un negocio propio. Servicios y promociones se consultan dentro del mismo negocio; horarios y ausencias validan negocio, profesional y membresía activa.
- La disponibilidad es pública por diseño, pero devuelve horarios, no citas ni datos personales. Las rutas y relaciones usan UUID aleatorios.
- No encontré un camino directo de IDOR en las acciones revisadas. La cobertura automatizada integral contra IDs ajenos queda pendiente para S4.5; la prueba de S4.2 solo cubre la regla de reserva propia.
- Corrección S4.3: `getBusinessDashboardMetrics` recibe `ownerId` y limita los resultados con una unión a negocios que coincidan con ese propietario. La prueba de integración usa dos propietarios y confirma que cada uno solo obtiene las métricas de su negocio.
