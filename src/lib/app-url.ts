import "server-only";

const localBaseUrl = "http://localhost:3000";
const validHostname =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function vercelOrigin(hostname: string | undefined): string | null {
  if (!hostname || !validHostname.test(hostname)) return null;

  try {
    const url = new URL(`https://${hostname}`);
    return url.hostname.toLowerCase() === hostname.toLowerCase()
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

/** Returns the canonical public URL for this environment without trusting request headers. */
export function getAppBaseUrl(): string {
  const configuredUrl = process.env.BETTER_AUTH_URL;

  if (process.env.VERCEL_ENV === "preview") {
    const previewOrigin =
      vercelOrigin(process.env.VERCEL_URL) ??
      vercelOrigin(process.env.VERCEL_BRANCH_URL);

    if (!previewOrigin) {
      throw new Error(
        "Vercel Preview requiere VERCEL_URL o VERCEL_BRANCH_URL. Activa las variables de sistema de Vercel.",
      );
    }

    return previewOrigin;
  }

  return (
    configuredUrl ??
    vercelOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    localBaseUrl
  );
}

/** Trusts only this deployment and its configured production host. */
export function getTrustedAppOrigins(): string[] {
  const origins = new Set([new URL(getAppBaseUrl()).origin]);

  for (const hostname of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const origin = vercelOrigin(hostname);
    if (origin) origins.add(origin);
  }

  if (process.env.BETTER_AUTH_URL) {
    origins.add(new URL(process.env.BETTER_AUTH_URL).origin);
  }

  return [...origins];
}
