import { describe, expect, it } from "vitest";

import {
  createAuthRateLimitError,
  createRateLimitKey,
  evaluateRateLimit,
  getAuthAccountRateLimit,
  getRequestIdentifier,
} from "../../src/lib/rate-limit";

describe("límites de autenticación por cuenta", () => {
  it("normaliza el correo y aplica límites separados a acceso y registro", () => {
    expect(
      getAuthAccountRateLimit("/sign-in/email", {
        email: "  CLIENTE@Example.com ",
      }),
    ).toEqual({
      email: "cliente@example.com",
      maximum: 10,
      scope: "auth-account:/sign-in/email",
      windowSeconds: 900,
    });

    expect(
      getAuthAccountRateLimit("/sign-up/email", {
        email: "cliente@example.com",
      }),
    ).toEqual({
      email: "cliente@example.com",
      maximum: 5,
      scope: "auth-account:/sign-up/email",
      windowSeconds: 3_600,
    });
  });

  it("ignora endpoints y cuerpos sin un correo acotado", () => {
    expect(getAuthAccountRateLimit("/sign-out", { email: "a@b.com" })).toBe(
      null,
    );
    expect(getAuthAccountRateLimit("/sign-in/email", null)).toBe(null);
    expect(
      getAuthAccountRateLimit("/sign-in/email", { email: "a".repeat(321) }),
    ).toBe(null);
  });

  it("guarda identificadores HMAC sin incluir correos legibles", () => {
    const email = "cliente@example.com";
    const normalizedEmail = getAuthAccountRateLimit("/sign-in/email", {
      email: `  ${email.toUpperCase()} `,
    })?.email;
    const key = createRateLimitKey(
      "secret-for-tests",
      "auth-account:/sign-in/email",
      normalizedEmail ?? "",
    );
    const sameAccountKey = createRateLimitKey(
      "secret-for-tests",
      "auth-account:/sign-in/email",
      getAuthAccountRateLimit("/sign-in/email", { email })?.email ?? "",
    );

    expect(key).toMatch(/^[a-f0-9]{64}$/);
    expect(key).not.toContain(email);
    expect(sameAccountKey).toBe(key);
  });

  it("responde con estado 429 y un tiempo de espera legible por cliente", () => {
    const error = createAuthRateLimitError(42.2);

    expect(error.statusCode).toBe(429);
    expect(new Headers(error.headers).get("X-Retry-After")).toBe("43");
  });
});

describe("rate limit decisions", () => {
  it("allows requests up to the configured maximum", () => {
    expect(
      evaluateRateLimit({
        count: 5,
        maximum: 5,
        windowStartedAt: 1_000,
        windowSeconds: 60,
        now: 2_000,
      }).allowed,
    ).toBe(true);
  });

  it("blocks the next request and reports the remaining window", () => {
    expect(
      evaluateRateLimit({
        count: 6,
        maximum: 5,
        windowStartedAt: 1_000,
        windowSeconds: 60,
        now: 2_501,
      }),
    ).toEqual({ allowed: false, retryAfterSeconds: 59 });
  });

  it("allows a new request when the configured window has expired", () => {
    expect(
      evaluateRateLimit({
        count: 6,
        maximum: 5,
        windowStartedAt: 1_000,
        windowSeconds: 60,
        now: 61_000,
      }),
    ).toEqual({ allowed: true, retryAfterSeconds: 1 });
  });
});

describe("getRequestIdentifier", () => {
  it("uses the last validated address in the trusted proxy chain", () => {
    const headers = new Headers({
      "x-forwarded-for": "198.51.100.4, 203.0.113.8",
    });
    expect(getRequestIdentifier(headers)).toBe("203.0.113.8");
  });

  it("falls back safely when no valid address is present", () => {
    expect(
      getRequestIdentifier(
        new Headers({
          "x-forwarded-for": "forged",
          "x-real-ip": "198.51.100.4",
        }),
      ),
    ).toBe("unknown");
  });
});
