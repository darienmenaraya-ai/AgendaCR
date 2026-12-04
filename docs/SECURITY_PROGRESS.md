# Progreso de seguridad: AgendaCR

**Última actualización:** 2026-12-03 · **Rama:** `security/hardening`
**Paso actual:** S1.4 — Secretos en el historial de Git

| Paso | Nombre                          | Estado       | Gravedad hallada                                                         | Evidencia                                                                                                   | Pendiente manual                                 |
| ---- | ------------------------------- | ------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| S0.1 | Rama y línea base               | ✅ Completo  | Crítica reportada por npm, aún sin identificar                           | [Línea base](SECURITY_BASELINE.md); `npm ci`, `typecheck`, `lint`, 46 pruebas unitarias y `build`           | Ninguna                                          |
| S0.2 | Progreso e inventario           | ✅ Completo  | Sin clasificación en este paso                                           | [Inventario técnico](SECURITY_INVENTORY.md); rutas, acciones, tablas, variables y terceros inspeccionados   | Ninguna                                          |
| S0.3 | Modelo de amenazas              | ✅ Completo  | No se clasifican amenazas como fallos sin revisar controles              | [Modelo de amenazas](THREAT_MODEL.md)                                                                       | Ninguna                                          |
| S1.1 | Variables de entorno            | ✅ Completo  | Configuración sin validación central al iniciar                          | `src/lib/env-schema.ts`, `src/lib/env.ts` y `src/instrumentation.ts`; 8 pruebas unitarias nuevas            | Ninguna                                          |
| S1.2 | Claves fuera del navegador      | ✅ Completo  | Bajo: módulos de servidor sin marcador explícito; corregido              | Marcadores `server-only` en módulos sensibles; sin `NEXT_PUBLIC_*`; invitaciones sin indexación ni referrer | Ninguna                                          |
| S1.3 | Archivos y datos expuestos      | ✅ Completo  | No se encontraron secretos ni datos personales en los archivos revisados | `.env.local` ignorado; sin source maps de producción, archivos sensibles versionados o rutas de depuración  | Ninguna                                          |
| S1.4 | Secretos en el historial de Git | ⏳ Pendiente | No evaluado: falta un detector de secretos local                         | Gitleaks y TruffleHog no están instalados; no se escaneó el historial                                       | Instalar y ejecutar Gitleaks con redacción total |

## Hallazgos abiertos

- npm informó una vulnerabilidad crítica durante `npm ci`. Falta ejecutar y analizar `npm audit` en S2.2; no se conoce aún el paquete afectado ni su alcance.
- S1.4: aún no se ha escaneado todo el historial de Git. No se puede concluir que los commits antiguos estén libres de secretos hasta ejecutar Gitleaks.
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
- S1.4: instala Gitleaks con `winget install -e --id Gitleaks.Gitleaks`; abre una terminal nueva y ejecuta `gitleaks git --redact=100 --log-opts="--all" .`. Comparte solo el resultado redactado, revisándolo antes para confirmar que no aparezca ningún valor secreto.
- Las verificaciones de los paneles de Neon, GitHub, Resend y Vercel se registrarán cuando los pasos correspondientes requieran acceso a esas cuentas.
