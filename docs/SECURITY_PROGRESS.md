# Progreso de seguridad: AgendaCR

**Última actualización:** 2026-12-03 · **Rama:** `security/hardening`
**Paso actual:** S3.3 — Protección contra fuerza bruta y enumeración

| Paso | Nombre                                 | Estado      | Gravedad hallada                                                                      | Evidencia                                                                                                                                                         | Pendiente manual                                              |
| ---- | -------------------------------------- | ----------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| S0.1 | Rama y línea base                      | ✅ Completo | Crítica reportada inicialmente; dependencia identificada y corregida en S2.2          | [Línea base](SECURITY_BASELINE.md); `npm ci`, `typecheck`, `lint`, 46 pruebas unitarias y `build`                                                                 | Ninguna                                                       |
| S0.2 | Progreso e inventario                  | ✅ Completo | Sin clasificación en este paso                                                        | [Inventario técnico](SECURITY_INVENTORY.md); rutas, acciones, tablas, variables y terceros inspeccionados                                                         | Ninguna                                                       |
| S0.3 | Modelo de amenazas                     | ✅ Completo | No se clasifican amenazas como fallos sin revisar controles                           | [Modelo de amenazas](THREAT_MODEL.md)                                                                                                                             | Ninguna                                                       |
| S1.1 | Variables de entorno                   | ✅ Completo | Configuración sin validación central al iniciar                                       | `src/lib/env-schema.ts`, `src/lib/env.ts` y `src/instrumentation.ts`; 8 pruebas unitarias nuevas                                                                  | Ninguna                                                       |
| S1.2 | Claves fuera del navegador             | ✅ Completo | Bajo: módulos de servidor sin marcador explícito; corregido                           | Marcadores `server-only` en módulos sensibles; sin `NEXT_PUBLIC_*`; invitaciones sin indexación ni referrer                                                       | Ninguna                                                       |
| S1.3 | Archivos y datos expuestos             | ✅ Completo | No se encontraron secretos ni datos personales en los archivos revisados              | `.env.local` ignorado; sin source maps de producción, archivos sensibles versionados o rutas de depuración                                                        | Ninguna                                                       |
| S1.4 | Secretos en el historial de Git        | ✅ Completo | Gitleaks no encontró secretos en el historial revisado                                | Gitleaks 8.30.1; 41 commits, 1.37 MB; `--redact=100 --log-opts="--all"`                                                                                           | Ninguna                                                       |
| S1.5 | Rotación de claves comprometidas       | ✅ Completo | Credenciales de Neon y Better Auth compartidas fuera de Git; reemplazadas manualmente | El desarrollador confirmó que completó la rotación; los valores no se guardan aquí                                                                                | Ninguna                                                       |
| S2.1 | Actualizaciones críticas del framework | ✅ Completo | Next.js 16.4.6 actualizado a 16.5.0; React permanece en 19.3.0                        | Avisos oficiales revisados; versiones instaladas y lockfile confirmados; typecheck, lint, 54 pruebas, formato y build correctos                                   | Ninguna                                                       |
| S2.2 | Auditoría de dependencias              | ✅ Completo | cross-spawn 7.0.6 con vulnerabilidades críticas/altas en Windows; corregido a 7.1.2   | npm audit reporta 0 vulnerabilidades; incluido por @ai-sdk/mcp y ESLint; typecheck, lint, 54 pruebas, formato y build correctos                                   | Ninguna                                                       |
| S2.3 | Verificación de paquetes               | ✅ Completo | Sin nombres sospechosos ni scripts de instalación en dependencias directas            | 29 paquetes directos con lockfile e integridad; CI usa npm ci; repositorios esperados; @ai-sdk/react y temporal-polyfill pasan a revisión de uso en S2.4          | Ninguna                                                       |
| S2.4 | Dependencias sin uso                   | ✅ Completo | @ai-sdk/react estaba declarado pero no se utilizaba; retirado                         | Eliminado @ai-sdk/react y actualizados package.json/package-lock.json; temporal-polyfill se conserva porque FullCalendar lo declara como peer; 0 vulnerabilidades | Ninguna                                                       |
| S2.5 | Mantenimiento continuo                 | ✅ Completo | No había automatización de actualizaciones ni versión Node declarada                  | Dependabot semanal para npm y GitHub Actions, agrupa versiones minor/patch; `.nvmrc` y `engines.node` fijan Node 24, alineado con CI                              | Activar alertas de seguridad en GitHub                        |
| S3.1 | Configuración general de autenticación | ✅ Completo | El endpoint de cambio de contraseña no revocaba otras sesiones por defecto; corregido | Origen fijo explícito; sesiones con expiración de 7 días y renovación diaria; hook fuerza revocación; 3 pruebas unitarias nuevas                                  | Confirmar secreto diferente por entorno antes del despliegue  |
| S3.2 | Contraseñas                            | ✅ Completo | Registro aceptaba 8 caracteres y no revisaba contraseñas filtradas; corregido         | Scrypt predeterminado de Better Auth; alta/cambio requiere 15–128 caracteres; login conserva compatibilidad; HIBP en producción; 3 pruebas nuevas                 | Verificar conectividad de HIBP en el smoke test de producción |

## Hallazgos abiertos

- S3.2: el inicio de sesión mantiene el mínimo anterior para no bloquear cuentas existentes; el mínimo de 15 se aplica al crear o cambiar contraseñas.
- S2.4: se retiró @ai-sdk/react por no tener usos en el proyecto. temporal-polyfill se mantiene porque FullCalendar lo declara como dependencia peer.
- S1.4: Gitleaks no encontró secretos en los 41 commits y referencias locales revisados. Esto no cubre secretos compartidos fuera del historial de Git; se consideran en S1.5.
- S1.5: un mensaje anterior incluyó credenciales de conexión de Neon y `BETTER_AUTH_SECRET`. El desarrollador confirmó que las reemplazó; no se guardan sus valores aquí.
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
- S1.5: rotación manual de Neon y `BETTER_AUTH_SECRET` confirmada por el desarrollador. No compartir esos valores por chat ni Git.
- S2.5: la configuración `.github/dependabot.yml` está en `security/hardening`; integrarla a `main` para activar las actualizaciones programadas. La captura confirma que Dependabot alerts y Dependabot security updates están activados.
- S3.1: antes de desplegar, verificar que `BETTER_AUTH_SECRET` sea aleatorio y distinto en cada entorno; no compartir el valor por chat ni Git.
- S3.2: durante la verificación de producción, confirmar que el endpoint de Have I Been Pwned esté accesible. Si falla, el plugin no permite completar altas o cambios de contraseña.
- Las verificaciones de los paneles de Neon, GitHub, Resend y Vercel se registrarán cuando los pasos correspondientes requieran acceso a esas cuentas.
