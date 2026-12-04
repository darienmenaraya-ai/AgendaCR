# Progreso de seguridad: AgendaCR

**Última actualización:** 2026-12-03 · **Rama:** `security/hardening`
**Paso actual:** S1.5 — Rotación de claves comprometidas

| Paso | Nombre                           | Estado       | Gravedad hallada                                                         | Evidencia                                                                                                   | Pendiente manual                |
| ---- | -------------------------------- | ------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------- |
| S0.1 | Rama y línea base                | ✅ Completo  | Crítica reportada por npm, aún sin identificar                           | [Línea base](SECURITY_BASELINE.md); `npm ci`, `typecheck`, `lint`, 46 pruebas unitarias y `build`           | Ninguna                         |
| S0.2 | Progreso e inventario            | ✅ Completo  | Sin clasificación en este paso                                           | [Inventario técnico](SECURITY_INVENTORY.md); rutas, acciones, tablas, variables y terceros inspeccionados   | Ninguna                         |
| S0.3 | Modelo de amenazas               | ✅ Completo  | No se clasifican amenazas como fallos sin revisar controles              | [Modelo de amenazas](THREAT_MODEL.md)                                                                       | Ninguna                         |
| S1.1 | Variables de entorno             | ✅ Completo  | Configuración sin validación central al iniciar                          | `src/lib/env-schema.ts`, `src/lib/env.ts` y `src/instrumentation.ts`; 8 pruebas unitarias nuevas            | Ninguna                         |
| S1.2 | Claves fuera del navegador       | ✅ Completo  | Bajo: módulos de servidor sin marcador explícito; corregido              | Marcadores `server-only` en módulos sensibles; sin `NEXT_PUBLIC_*`; invitaciones sin indexación ni referrer | Ninguna                         |
| S1.3 | Archivos y datos expuestos       | ✅ Completo  | No se encontraron secretos ni datos personales en los archivos revisados | `.env.local` ignorado; sin source maps de producción, archivos sensibles versionados o rutas de depuración  | Ninguna                         |
| S1.4 | Secretos en el historial de Git  | ✅ Completo  | Gitleaks no encontró secretos en el historial revisado                   | Gitleaks 8.30.1; 41 commits, 1.37 MB; `--redact=100 --log-opts="--all"`                                     | Ninguna                         |
| S1.5 | Rotación de claves comprometidas | ⏳ Pendiente | Credenciales de Neon y Better Auth compartidas fuera de Git              | No aparecieron en Git; se marcaron para rotación tras revisar mensajes previos                              | Rotarlas en Neon y `.env.local` |

## Hallazgos abiertos

- npm informó una vulnerabilidad crítica durante `npm ci`. Falta ejecutar y analizar `npm audit` en S2.2; no se conoce aún el paquete afectado ni su alcance.
- S1.4: Gitleaks no encontró secretos en los 41 commits y referencias locales revisados. Esto no cubre secretos compartidos fuera del historial de Git; se consideran en S1.5.
- S1.5: un mensaje anterior incluyó credenciales de conexión de Neon y `BETTER_AUTH_SECRET`. No se guardan sus valores aquí; hay que reemplazarlos manualmente.
- La validación central de variables está implementada en S1.1. Las integraciones de Resend, cron e IA permanecen opcionales; la configuración solo informa nombres de variables inválidas y no sus valores.
- La revisión de seguridad del código no ha comenzado; no se consideran certificados los controles existentes solo por aparecer en el inventario.

## Riesgos aceptados

- El enlace de invitación contiene un token bearer porque el invitado lo necesita para continuar el flujo. La base guarda solo su hash, vence en siete días y aceptar requiere iniciar sesión con el correo invitado; la página no permite indexación y usa `no-referrer`.
- El repositorio es público: los documentos `docs/SECURITY_*.md` y las capturas de demostración también son visibles desde GitHub. No se detectaron secretos ni datos personales en esos archivos.
- Los límites de Resend sin dominio propio se documentarán como decisión de alcance, no como protección de seguridad.

## Requisitos para funciones futuras

- Subida de imágenes/archivos: comprobar tipo real, tamaño, nombre generado, almacenamiento externo, autorización y límites; rechazar SVG o sanitizarlo.
- Autenticación social: validar redirecciones exactas, `state` y datos aceptados del proveedor antes de habilitarla.
- Proveedor de pagos/webhooks: verificar firmas, aplicar idempotencia y no confiar en valores recibidos del navegador.
- Si se agrega 2FA para propietarios, evaluar recuperación de cuenta y protección de los factores antes de implementarla.

## Acciones manuales pendientes del desarrollador

- No hay una acción manual requerida para S0.2.
- S1.5: restablecer la contraseña del rol de Neon en las ramas principal y de pruebas, actualizar las cadenas correspondientes en `.env.local`, y reemplazar `BETTER_AUTH_SECRET` por un valor aleatorio nuevo. Nunca compartir esos valores por chat ni Git.
- Las verificaciones de los paneles de Neon, GitHub, Resend y Vercel se registrarán cuando los pasos correspondientes requieran acceso a esas cuentas.
