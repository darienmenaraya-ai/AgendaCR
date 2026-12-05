import "server-only";

import { APIError } from "better-auth/api";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { logServerError } from "./safe-error-log";
import { cleanupExpiredData } from "./expired-data-cleanup";

import { sql } from "drizzle-orm";

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export type AuthAccountRateLimit = {
  email: string;
  maximum: number;
  scope: string;
  windowSeconds: number;
};

const AUTH_ACCOUNT_LIMITS: Record<
  string,
  { maximum: number; windowSeconds: number }
> = {
  "/sign-in/email": { maximum: 10, windowSeconds: 15 * 60 },
  "/sign-up/email": { maximum: 5, windowSeconds: 60 * 60 },
};

/** Return a normalized account bucket for supported Better Auth endpoints. */
export function getAuthAccountRateLimit(
  path: string,
  body: unknown,
): AuthAccountRateLimit | null {
  const rule = AUTH_ACCOUNT_LIMITS[path];
  if (
    !rule ||
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return null;
  }

  const email = "email" in body ? body.email : null;
  if (
    typeof email !== "string" ||
    email.length > 320 ||
    email.trim().length === 0
  ) {
    return null;
  }

  return {
    email: email.trim().toLowerCase(),
    maximum: rule.maximum,
    scope: `auth-account:${path}`,
    windowSeconds: rule.windowSeconds,
  };
}

/** HMAC identifiers so account emails and client addresses are not stored raw. */
export function createRateLimitKey(
  secret: string,
  scope: string,
  identifier: string,
): string {
  return createHmac("sha256", secret)
    .update(`${scope}:${identifier}`)
    .digest("hex");
}

export function createAuthRateLimitError(retryAfterSeconds: number): APIError {
  const retryAfter = Math.max(1, Math.ceil(retryAfterSeconds));
  return new APIError(
    "TOO_MANY_REQUESTS",
    { message: "Demasiadas solicitudes. Inténtalo de nuevo más tarde." },
    { "X-Retry-After": String(retryAfter) },
  );
}

export function evaluateRateLimit({
  count,
  maximum,
  windowStartedAt,
  windowSeconds,
  now,
}: {
  count: number;
  maximum: number;
  windowStartedAt: number;
  windowSeconds: number;
  now: number;
}): RateLimitResult {
  const windowExpired = windowStartedAt + windowSeconds * 1_000 <= now;
  return {
    allowed: windowExpired || count <= maximum,
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((windowStartedAt + windowSeconds * 1_000 - now) / 1_000),
    ),
  };
}

/** Use the platform-provided address; never persist raw IP addresses. */
export function getRequestIdentifier(headers: Headers): string {
  const isVercel = Boolean(process.env.VERCEL);
  const forwardedFor = headers.get(
    isVercel ? "x-vercel-forwarded-for" : "x-forwarded-for",
  );
  const candidate = isVercel
    ? forwardedFor?.trim()
    : forwardedFor?.split(",").at(-1)?.trim();
  if (candidate && isIP(candidate)) return candidate;

  return "unknown";
}

/** Atomic, database-backed fixed-window counter shared by all app instances. */
export async function checkRateLimit({
  scope,
  identifier,
  maximum,
  windowSeconds,
}: {
  scope: string;
  identifier: string;
  maximum: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("No se pudo inicializar el límite de solicitudes.");
  }

  const key = createRateLimitKey(secret, scope, identifier);
  const now = Date.now();
  const cutoff = now - windowSeconds * 1_000;

  const { db } = await import("@/db");
  const { rateLimit } = await import("@/db/schema");
  const [counter] = await db
    .insert(rateLimit)
    .values({ key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`CASE WHEN ${rateLimit.lastRequest} <= ${cutoff} THEN 1 ELSE ${rateLimit.count} + 1 END`,
        lastRequest: sql`CASE WHEN ${rateLimit.lastRequest} <= ${cutoff} THEN ${now} ELSE ${rateLimit.lastRequest} END`,
      },
    })
    .returning({
      count: rateLimit.count,
      windowStartedAt: rateLimit.lastRequest,
    });

  // Keep identifiers from abandoned windows from accumulating indefinitely.
  if (Math.random() < 0.01) {
    try {
      await cleanupExpiredData(new Date(now));
    } catch (error) {
      // Expired-record cleanup is best effort and must not block a request.
      logServerError("No se pudieron limpiar registros vencidos.", error);
    }
  }

  return evaluateRateLimit({
    count: counter?.count ?? maximum + 1,
    maximum,
    windowStartedAt: counter?.windowStartedAt ?? now,
    windowSeconds,
    now,
  });
}

export async function consumeAuthRateLimit(
  key: string,
  rule: { window: number; max: number },
): Promise<{ allowed: boolean; retryAfter: number | null }> {
  const result = await checkRateLimit({
    scope: "better-auth",
    identifier: key,
    maximum: rule.max,
    windowSeconds: rule.window,
  });

  return {
    allowed: result.allowed,
    retryAfter: result.allowed ? null : result.retryAfterSeconds,
  };
}
