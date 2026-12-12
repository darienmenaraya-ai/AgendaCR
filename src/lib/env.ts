import "server-only";

import { parseServerEnvironment } from "./env-schema";

/** Comprueba la configuración del proceso sin imprimir valores confidenciales. */
export function validateServerEnvironment(): void {
  parseServerEnvironment(process.env);
}
