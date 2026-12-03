import { describe, expect, it } from "vitest";

import { parseServerEnvironment } from "../../src/lib/env-schema";

const validEnvironment = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/agendacr",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  NODE_ENV: "development",
} satisfies NodeJS.ProcessEnv;

describe("configuración del servidor", () => {
  it("acepta la configuración mínima y mantiene opcionales las integraciones", () => {
    const environment = parseServerEnvironment(validEnvironment);

    expect(environment.DATABASE_URL).toBe(validEnvironment.DATABASE_URL);
    expect(environment.RESEND_API_KEY).toBeUndefined();
    expect(environment.RESEND_FROM_EMAIL).toBeUndefined();
    expect(environment.CRON_SECRET).toBeUndefined();
    expect(environment.AI_API_KEY).toBeUndefined();
  });

  it("rechaza variables obligatorias inválidas sin incluir sus valores en el error", () => {
    const secret = "clave-demasiado-corta";

    expect(() =>
      parseServerEnvironment({
        ...validEnvironment,
        BETTER_AUTH_SECRET: secret,
      }),
    ).toThrow("BETTER_AUTH_SECRET");

    try {
      parseServerEnvironment({
        ...validEnvironment,
        BETTER_AUTH_SECRET: secret,
      });
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });

  it("requiere una URL de base de datos", () => {
    const { DATABASE_URL, ...missingDatabaseUrl } = validEnvironment;

    expect(DATABASE_URL).toBeDefined();
    expect(() => parseServerEnvironment(missingDatabaseUrl)).toThrow(
      "DATABASE_URL",
    );
  });

  it("requiere HTTPS para la URL de autenticación en producción", () => {
    expect(() =>
      parseServerEnvironment({
        ...validEnvironment,
        BETTER_AUTH_URL: "http://agendacr.example",
        NODE_ENV: "production",
      }),
    ).toThrow("BETTER_AUTH_URL");
  });

  it("rechaza protocolos no web y credenciales dentro de la URL de autenticación", () => {
    for (const url of [
      "ftp://agendacr.example",
      "https://user:password@agendacr.example",
    ]) {
      expect(() =>
        parseServerEnvironment({ ...validEnvironment, BETTER_AUTH_URL: url }),
      ).toThrow("BETTER_AUTH_URL");
    }
  });

  it("acepta HTTP local incluso al probar un build de producción", () => {
    expect(() =>
      parseServerEnvironment({ ...validEnvironment, NODE_ENV: "production" }),
    ).not.toThrow();
  });

  it("permite integraciones opcionales vacías, pero valida secretos configurados", () => {
    expect(() =>
      parseServerEnvironment({
        ...validEnvironment,
        RESEND_API_KEY: "",
        RESEND_FROM_EMAIL: "",
        CRON_SECRET: "",
        AI_API_KEY: "",
      }),
    ).not.toThrow();

    expect(() =>
      parseServerEnvironment({
        ...validEnvironment,
        CRON_SECRET: "short",
      }),
    ).toThrow("CRON_SECRET");
  });

  it("rechaza URLs de base de datos y zonas horarias mal formadas", () => {
    expect(() =>
      parseServerEnvironment({
        ...validEnvironment,
        DATABASE_URL: "https://example.com",
      }),
    ).toThrow("DATABASE_URL");

    expect(() =>
      parseServerEnvironment({
        ...validEnvironment,
        APP_TIMEZONE: "Costa-Rica-no-existe",
      }),
    ).toThrow("APP_TIMEZONE");
  });
});
