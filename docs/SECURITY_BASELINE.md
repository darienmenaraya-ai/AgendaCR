# Línea base de seguridad: AgendaCR

**Fecha:** 2026-12-03 · **Rama:** `security/hardening` · **Paso:** S0.1 — Rama y línea base
**Estado:** antes de modificar el código por motivos de seguridad.

## Entorno y versiones

- Node.js: `v24.14.0`.
- Next.js: `16.4.6`.
- React: `19.3.0`.
- Better Auth: `1.7.27`.
- Adaptador Drizzle para Better Auth: `1.7.27`.
- Drizzle ORM: `1.0.0-rc.6`.
- Neon serverless: `1.2.1`.
- Zod: `4.6.7`.
- Gestor de paquetes y lockfile: npm y `package-lock.json`.

## Comprobaciones iniciales

| Comprobación        | Resultado                  | Observación                                                                                                                                                                  |
| ------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`            | Correcto                   | Instaló 454 paquetes. npm informó una vulnerabilidad crítica; el paquete y su alcance quedan pendientes de análisis en S2.2. También mostró que ESLint 9.39.5 está obsoleto. |
| `npm run typecheck` | Correcto                   | `tsc --noEmit` terminó sin errores.                                                                                                                                          |
| `npm run lint`      | Correcto                   | ESLint terminó sin errores.                                                                                                                                                  |
| `npm test`          | Correcto                   | 11 archivos y 46 pruebas unitarias pasaron.                                                                                                                                  |
| `npm run build`     | Correcto con acceso de red | El primer intento no pudo descargar las fuentes Geist de Google Fonts. Al repetir la compilación con acceso de red, Next.js 16.4.6 compiló y generó las rutas correctamente. |

La instalación limpia inicialmente encontró un archivo de `node_modules` bloqueado por el servidor local de desarrollo. Se detuvo ese servidor y `npm ci` terminó correctamente. No se modificó el código de la aplicación durante estas comprobaciones.

## Aislamiento de bases de datos comprobado

La configuración de pruebas unitarias incluye solo `tests/unit/**/*.test.ts`. Las pruebas de integración usan `DATABASE_TEST_URL` y comparan su host con `DATABASE_URL` antes de conectarse. En la configuración local actual, los hosts de `DATABASE_URL`, `DATABASE_TEST_URL` y `DATABASE_DEMO_URL` son diferentes. No se ejecutaron pruebas de integración ni se escribieron datos en ninguna base durante S0.1.

## Hallazgos que requieren seguimiento

- **Pendiente de análisis en S2.2:** npm reportó una vulnerabilidad crítica durante la instalación limpia. Aún no se ejecutó `npm audit`; por tanto, no se atribuye a una dependencia concreta ni se propone actualizar paquetes en este paso.
- **Pendiente de revisión en S2.1:** el build exitoso verifica compilación, pero la vigencia de seguridad de Next.js y React se contrastará con avisos oficiales en el paso correspondiente.
