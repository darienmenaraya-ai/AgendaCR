# Modelo de amenazas de AgendaCR

**Fecha:** 2026-12-03 · **Rama:** `security/hardening` · **Paso:** S0.3

## Activos que debemos proteger

- Cuentas, credenciales, sesiones y tokens de invitación.
- Datos personales de clientes y profesionales: nombre, correo, teléfono y notas privadas.
- Citas, disponibilidad, horarios, políticas, precios, descuentos y reputación de cada negocio.
- Referencias e importes de pagos manuales por SINPE Móvil. La aplicación no procesa tarjetas.
- Secretos de Neon, Better Auth, Resend, OpenAI y despliegue; código y flujo de CI del repositorio.

## Quién podría atacar

- Visitante anónimo o bot que automatiza registro, consultas de disponibilidad o solicitudes.
- Cliente autenticado malicioso que altera identificadores, repite acciones o intenta acceder a citas ajenas.
- Profesional o propietario que intenta consultar o modificar datos de otro empleado o negocio.
- Atacante con una cuenta o un token de invitación robados.
- Persona que compromete una dependencia, un secreto o una cuenta de GitHub, Neon, Resend o Vercel.

## Superficies de entrada y límites de confianza

- Formularios públicos y autenticados, `searchParams`, slugs y tokens de invitación.
- Server Actions y API: Better Auth, disponibilidad, calendario, asistente y recordatorios programados.
- Cookies y sesiones; consultas entre negocios y roles; base de datos Neon.
- Correos de verificación, invitaciones, citas y recordatorios enviados con Resend.
- Mensajes del asistente enviados al proveedor de IA cuando esa integración está configurada.
- Dependencias npm, migraciones y scripts, GitHub Actions y configuración de hosting.

## Abusos relevantes para AgendaCR

1. Crear muchas reservas para bloquear la agenda o agotar recursos; competir por el mismo horario o manipular fechas y zonas horarias.
2. Cambiar un ID para leer, cancelar o reprogramar citas, pagos, notas, horarios o datos de otro cliente o negocio (IDOR/aislamiento entre tenants).
3. Usar el envío de correo para molestar a terceros, enumerar cuentas o consumir la cuota disponible.
4. Cambiar precio, duración, descuento, servicio, rol o estado de una cita desde el navegador, ignorando el valor autorizado del servidor.
5. Robar una sesión, abusar de intentos de acceso o reutilizar invitaciones y enlaces vencidos.
6. Enviar texto con XSS, instrucciones maliciosas al asistente o solicitudes repetidas al cron/API.
7. Exponer credenciales en Git, logs, errores, paquetes, navegador o variables compartidas entre demo, pruebas y producción.

## Prioridades para la revisión

Primero se comprobarán secretos y configuración; después autenticación, autorización por usuario/negocio, validación, límites de abuso, integridad de reservas y protección de datos. Las medidas que ya aparecen en el código (por ejemplo, Zod, limitadores, autorización de cron y restricciones de PostgreSQL) son pistas para revisar, no controles certificados hasta probarlas. La IA tiene código pero no se harán llamadas que consuman créditos; no hay carga de archivos ni OAuth en el inventario actual.

## Alcance y límites

Este modelo orienta una revisión técnica de un proyecto de portafolio. No afirma que el sistema sea invulnerable ni reemplaza una evaluación legal o una auditoría externa. No se identificaron riesgos aceptados en S0.3; las hipótesis se confirmarán o descartarán al revisar cada control.
