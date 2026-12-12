# AgendaCR

AgendaCR es una plataforma de reservas para negocios de servicios en Costa Rica. Los clientes pueden consultar servicios y horarios, solicitar una cita y revisar sus reservas. Cada negocio administra su agenda desde un espacio privado.

## Capturas

<table>
  <tr>
    <th>Página principal en escritorio</th>
    <th>Página principal en móvil</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/home-desktop.jpg" alt="Página principal de AgendaCR en una pantalla de escritorio" /></td>
    <td><img src="docs/screenshots/home-mobile.jpg" width="260" alt="Página principal de AgendaCR en una pantalla móvil" /></td>
  </tr>
  <tr>
    <th>Inicio de sesión en móvil</th>
    <th>Registro en móvil</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/signin-mobile.jpg" width="260" alt="Formulario de inicio de sesión de AgendaCR en móvil" /></td>
    <td><img src="docs/screenshots/signup-mobile.jpg" width="260" alt="Formulario de registro de AgendaCR en móvil" /></td>
  </tr>
</table>

## Tecnologías

- Next.js 16 con App Router y React 19
- TypeScript estricto
- Tailwind CSS 4
- Better Auth para cuentas y sesiones
- PostgreSQL en Neon con Drizzle ORM
- Zod para validar datos en el servidor y formularios

## Requisitos

- Node.js 24.x (la versión fijada por este repositorio)
- npm
- Una base PostgreSQL en Neon

## Preparar el proyecto

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Crea un proyecto en Neon. En **Connect**, copia dos cadenas: con **Connection pooling** activado para `DATABASE_URL` (la aplicación) y desactivado para `DATABASE_URL_UNPOOLED` (las migraciones de Drizzle).

3. Abre `.env.local` en la raíz del proyecto y pega ambas cadenas en sus variables correspondientes:

   ```env
   DATABASE_URL=postgresql://...-pooler.../neondb?sslmode=require
   DATABASE_URL_UNPOOLED=postgresql://.../neondb?sslmode=require
   ```

   La clave aleatoria de `BETTER_AUTH_SECRET` ya se genera localmente al preparar el proyecto. Si necesitas crear otra, usa Node.js:

   ```bash
   node -p "require('node:crypto').randomBytes(32).toString('base64url')"
   ```

   Guarda el resultado en `BETTER_AUTH_SECRET`. No compartas ni subas `.env.local` al repositorio.

4. Aplica las migraciones a Neon:

   ```bash
   npm run db:migrate
   ```

   Esto crea las tablas y la restricción de PostgreSQL que impide citas solapadas para un mismo profesional.

5. Inicia la aplicación:

   ```bash
   npm run dev
   ```

   Abre [http://localhost:3000](http://localhost:3000).

## Base de demostración y datos ficticios

La versión pública del portafolio usa una base Neon exclusiva, separada de tus datos actuales. En `.env.local`, `DATABASE_DEMO_URL` contiene la conexión directa con permisos de migración y `DATABASE_DEMO_RUNTIME_URL` la conexión agrupada de la aplicación usando el rol limitado `agendacr_runtime`. Las migraciones comprueban que el endpoint demo no sea el de producción ni el de pruebas y registran su historial en el esquema `drizzle_demo`.

Aplica el esquema y carga el negocio de muestra:

```bash
npm run db:migrate:demo
npm run db:seed:demo
```

El sembrado es repetible y solo usa `DATABASE_DEMO_URL`. Crea siete negocios ficticios: Estudio Brisa, Loto Estética, Clínica Sonrisa, Canchas Horizonte, Ruta Verde Taller, Amanecer Yoga y Patitas Veterinaria. Cada uno incluye servicios con precios de ejemplo, profesionales, horarios, citas pasadas, reseñas en cantidades y calificaciones variadas (máximo ocho por negocio) y una promoción. Sus enlaces son `/agendacr-demo-estudio-brisa`, `/agendacr-demo-loto-estetica`, `/agendacr-demo-clinica-sonrisa`, `/agendacr-demo-canchas-horizonte`, `/agendacr-demo-ruta-verde`, `/agendacr-demo-amanecer-yoga` y `/agendacr-demo-patitas-veterinaria`. Los perfiles usan direcciones `.invalid`, no tienen contraseñas ni cuentas de acceso y no contienen datos reales.

Para Vercel, configura `DATABASE_URL` con el valor de `DATABASE_DEMO_RUNTIME_URL` y un `BETTER_AUTH_SECRET` nuevo para ese despliegue. No configures allí las URLs de producción, migración o pruebas. Los visitantes pueden registrarse, administrar negocios y reservar citas; el contenido inicial es ficticio.

### Alcance de la demo de portafolio

AgendaCR se publicará con la URL `*.vercel.app`; no necesita dominio propio. Resend y el asistente de IA quedan fuera de esta entrega: no agregues `RESEND_API_KEY`, `RESEND_FROM_EMAIL` ni `AI_API_KEY` a Vercel. El registro y las reservas funcionan sin correo; las invitaciones se pueden compartir desde el panel. Sin `AI_API_KEY`, el asistente no aparece y no genera consumo de API. La demo usa únicamente la base Neon separada y los datos ficticios descritos arriba.

Para la configuración inicial de Vercel, usa **Node.js 24.x**. En los entornos **Production** y **Preview**, configura `DATABASE_URL` con la conexión agrupada del proyecto Neon Demo y `BETTER_AUTH_URL` con la URL `vercel.app` de producción. Configura un `BETTER_AUTH_SECRET` estable para Preview y otro distinto para Production. No agregues las URLs de AgendaCR principal, migraciones, pruebas ni la clave de OpenAI.

Antes de configurar Vercel, ejecuta `npm run deploy:check` en la terminal de VS Code. Es una comprobación de solo lectura que conecta con `DATABASE_DEMO_RUNTIME_URL` y confirma el rol de permisos limitados, la separación de ramas, los negocios ficticios y las protecciones SQL. La comprobación no muestra las URLs ni cambia datos; si algo falta, indica qué configuración revisar.

Activa **Automatically expose System Environment Variables** en la configuración de Vercel. AgendaCR usa los hosts del despliegue que Vercel asigna para construir enlaces correctos en previews y permitir Better Auth solo desde el URL exacto del despliegue y el host de producción configurado. No se confía en cualquier subdominio `vercel.app`. Los despliegues Preview y Production usan la base Neon Demo; crea y prueba datos ficticios únicamente en esa base. Cambiar variables de entorno requiere crear un nuevo despliegue.

## Flujo disponible

1. Crea una cuenta en `/registro`.
2. En `/inicio`, registra el negocio, agrega servicios y configura los horarios y ausencias.
3. Abre la página pública del negocio desde el panel. Su dirección usa el identificador del negocio: `http://localhost:3000/<slug>`.
4. Un cliente inicia sesión, selecciona un servicio y un espacio disponible, y envía la solicitud.
5. El dueño puede confirmar o cancelar la solicitud. Después de su hora de finalización, puede marcarla como completada o como inasistencia.

Los horarios se calculan en la zona horaria del negocio y se guardan como instantes UTC.

Cada negocio puede configurar la anticipación mínima para reservar y el plazo para cancelar o reprogramar desde los datos del negocio. Los clientes ven estas reglas en el perfil público y en sus citas; el servidor las vuelve a comprobar al consultar horarios y guardar los cambios.

Las personas con una cuenta pueden guardar negocios desde el directorio y consultarlos en `/favoritos`. Solo la cuenta que creó cada favorito puede verlo o quitarlo. Los clientes pueden reprogramar sus citas activas desde **Mis citas**, hasta dos horas antes del horario actual.

Después de que una cita se marca como completada, el cliente puede publicar una reseña verificada con una calificación de 1 a 5 y un comentario opcional. Cada cita admite una sola reseña; los perfiles públicos y el directorio muestran el promedio y las opiniones sin revelar el nombre del cliente.

Si no hay horarios para un servicio y fecha, un cliente con sesión puede apuntarse a la lista de espera. Si una cancelación o reprogramación libera ese espacio, AgendaCR comprueba que siga disponible y, con Resend configurado, avisa primero a la persona que lleva más tiempo esperando. El aviso no reserva la cita. Sin correo configurado, la solicitud permanece visible para el negocio en el panel.

El equipo puede guardar una nota privada por cliente y negocio desde una de sus citas. La nota no aparece para el cliente ni para otros negocios; los miembros activos del equipo pueden consultarla y actualizarla.

El panel incluye un directorio privado de clientes por negocio, con búsqueda por nombre, correo o negocio, un resumen de visitas completadas y acceso a sus notas privadas.

AgendaCR incluye un manifiesto web y un modo instalable. El service worker conserva recursos estáticos y muestra una página sin conexión; no almacena citas, sesiones ni respuestas de la API en caché.

Para sumar profesionales, envía una invitación desde la sección **Equipo** en `/inicio`. Si Resend está configurado, la persona recibirá un correo con un enlace de un solo uso; también puedes copiar el enlace desde el panel. La persona debe iniciar sesión o crear una cuenta con el correo invitado. El enlace vence en siete días. Tras aceptarlo, asigna los servicios que ofrecerá y configura su horario y ausencias desde el panel.

Los clientes pueden reportar pagos manuales por SINPE Móvil con monto y referencia desde **Mis citas**. El negocio verifica o rechaza cada reporte desde la agenda; un rechazo requiere explicar el motivo. AgendaCR no recibe ni mueve dinero y permite registrar varios abonos por cita.

Los negocios pueden crear códigos promocionales de porcentaje o monto fijo y definir fechas de vigencia. El cliente valida el código antes de enviar la reserva; el servidor lo vuelve a comprobar y guarda el precio original, el descuento y el total en la cita. Así, los cambios posteriores en el precio del servicio o en la promoción no alteran el historial. Los códigos no tienen límite de usos en esta versión.

## Decisiones importantes

### Arquitectura del flujo de reserva

```mermaid
flowchart TD
    Cliente[Cliente] --> Perfil[Perfil público del negocio]
    Perfil --> Disponibilidad[API de disponibilidad]
    Disponibilidad --> Motor[Motor de horarios, servicios y ausencias]
    Motor --> Neon[(PostgreSQL en Neon)]
    Cliente --> Acceso[Better Auth]
    Acceso --> Reserva[Server Action de reserva]
    Reserva --> Validacion[Zod, permisos y disponibilidad actual]
    Validacion --> Restriccion[Restricción anti-solapamiento]
    Restriccion --> Neon
    Neon --> Correo[Resend, si está configurado]
    Negocio[Equipo del negocio] --> Panel[Panel privado]
    Panel --> Neon
```

- La disponibilidad se consulta en `/api/availability` y se vuelve a validar en el servidor al solicitar una cita.
- PostgreSQL aplica una restricción de exclusión para que dos solicitudes simultáneas no reserven el mismo horario del profesional. La migración personalizada está en `drizzle/`.
- PostgreSQL también serializa los cambios de agenda de cada profesional para impedir que una ausencia y una cita se guarden simultáneamente en el mismo período. La migración comprueba primero que no haya solapamientos existentes.
- Las acciones que modifican datos comprueban la sesión y que la persona tenga acceso al negocio o a la cita.
- Los intentos de inicio de sesión y registro, las consultas de disponibilidad, las reservas, el calendario administrativo, los reportes de pago y las invitaciones tienen límites compartidos entre instancias, respaldados por Neon.
- Los servicios se desactivan para conservar el historial relacionado con citas anteriores.
- `npm run email:test` comprueba la API de Resend con `onboarding@resend.dev` y `delivered@resend.dev`. Es una simulación para desarrollo; no envía mensajes a clientes ni verifica una cuenta real.
- Las notificaciones de solicitud, confirmación, cancelación y reprogramación usan Resend si se configuran `RESEND_API_KEY` y `RESEND_FROM_EMAIL`. Si faltan, las citas siguen funcionando sin enviar correos.
- Los recordatorios por correo requieren Resend. La demo de portafolio no programa el cron ni envía correos; así evita ejecuciones inútiles sin `RESEND_API_KEY` y `RESEND_FROM_EMAIL`. El endpoint conserva su autorización para una futura activación.
- Al configurar `RESEND_API_KEY` y `RESEND_FROM_EMAIL`, Better Auth exige verificar el correo al registrarse y vuelve a solicitar un enlace si una persona intenta iniciar sesión sin verificarlo. El enlace vence en una hora y, al abrirlo, la cuenta inicia sesión automáticamente. Sin las credenciales de Resend, la verificación queda desactivada para que el desarrollo local siga funcionando. Para enviar invitaciones del equipo, configura esas mismas variables; si faltan, el enlace se puede compartir manualmente.

- El texto secundario del tema mantiene contraste suficiente sobre superficies claras, los cambios de disponibilidad se anuncian a lectores de pantalla y el calendario usa una lista semanal en pantallas estrechas.

## Comandos útiles

| Comando                    | Uso                                                                     |
| -------------------------- | ----------------------------------------------------------------------- |
| `npm run dev`              | Servidor local de desarrollo                                            |
| `npm run build`            | Compilación de producción                                               |
| `npm run start`            | Servidor de producción local                                            |
| `npm run lint`             | Revisión de ESLint                                                      |
| `npm run typecheck`        | Comprobación de TypeScript                                              |
| `npm test`                 | Ejecutar las pruebas unitarias                                          |
| `npm run email:test`       | Comprobar Resend con las direcciones de prueba                          |
| `npm run test:e2e`         | Probar páginas públicas y formularios en Chromium de escritorio y móvil |
| `npm run test:e2e:booking` | Probar registro y reserva completa usando solo la rama Neon de pruebas  |
| `npm run format`           | Formatear archivos con Prettier                                         |
| `npm run format:check`     | Verificar formato                                                       |
| `npm run db:generate`      | Generar una migración desde el esquema                                  |
| `npm run db:migrate`       | Aplicar migraciones pendientes                                          |
| `npm run db:migrate:test`  | Aplicar migraciones solo a la rama indicada por `DATABASE_TEST_URL`     |
| `npm run db:studio`        | Abrir Drizzle Studio                                                    |
| `npm run test:db`          | Probar la concurrencia en una rama Neon aislada                         |

La prueba `test:db` requiere `DATABASE_TEST_URL` en `.env.local`, con una rama de Neon separada de `DATABASE_URL`. `npm run db:migrate:test` aplica únicamente las migraciones de `drizzle-test/` a esa rama y usa un registro `drizzle_test` separado; falla si la URL coincide con la de la base principal. La prueba comprueba que PostgreSQL permita solo una de dos reservas simultáneas para el mismo profesional y horario, y que una reserva y una ausencia simultáneas no puedan solaparse. Elimina sus registros al terminar. No la ejecutes contra la rama con datos reales.

La prueba `test:e2e:booking` también requiere `DATABASE_TEST_URL` y valida el flujo desde el registro hasta la creación de una cita. Crea y borra un negocio, una cuenta y una cita temporales en esa rama. El comando se detiene si detecta que la rama de pruebas y la principal tienen el mismo host. No forma parte del CI porque depende de esa base de datos aislada.

Las pruebas de navegador verifican navegación, etiquetas accesibles, validación local de acceso y desbordamiento horizontal en escritorios y móviles. El flujo aislado de reserva también revisa a 320 px el panel del negocio y la vista de lista del calendario. La prueba completa de reserva con datos reales debe usar una rama Neon exclusiva para pruebas.

La primera vez, instala el navegador de pruebas con `npx playwright install chromium`.

## Variables de entorno

| Variable                    | Requerida             | Descripción                                                                           |
| --------------------------- | --------------------- | ------------------------------------------------------------------------------------- |
| `DATABASE_URL`              | Sí                    | Conexión agrupada de aplicación con `agendacr_runtime`                                |
| `DATABASE_URL_UNPOOLED`     | Sí                    | Conexión directa con `neondb_owner`, solo para migraciones de Drizzle                 |
| `DATABASE_TEST_URL`         | Solo pruebas DB       | Conexión de una rama Neon aislada para `npm run test:db`                              |
| `DATABASE_DEMO_URL`         | Solo preparación demo | Conexión directa de migraciones y carga de datos demo                                 |
| `DATABASE_DEMO_RUNTIME_URL` | Solo Vercel demo      | Conexión agrupada de AgendaCR Demo para copiar como `DATABASE_URL` en Vercel          |
| `BETTER_AUTH_SECRET`        | Sí                    | Clave aleatoria de al menos 32 caracteres                                             |
| `BETTER_AUTH_URL`           | Sí                    | URL base de la aplicación; localmente `http://localhost:3000`                         |
| `APP_TIMEZONE`              | No                    | Zona horaria predeterminada, `America/Costa_Rica`                                     |
| `RESEND_API_KEY`            | No                    | Clave de Resend para notificaciones de citas                                          |
| `RESEND_FROM_EMAIL`         | No                    | Remitente autorizado en Resend                                                        |
| `CRON_SECRET`               | No                    | Secreto para autenticar el cron de recordatorios, desactivado en el despliegue actual |
| `AI_API_KEY`                | No                    | Clave de API para habilitar el asistente de reservas                                  |
| `AI_MODEL`                  | No                    | Modelo de IA opcional                                                                 |

El asistente de reservas es opcional y queda desactivado en la demo de portafolio para evitar consumo de API. No configures `AI_API_KEY` ni `AI_MODEL` en Vercel. Si en el futuro decides activarlo, requiere una clave con cuota disponible y aplicará los límites de solicitudes documentados en el código.
