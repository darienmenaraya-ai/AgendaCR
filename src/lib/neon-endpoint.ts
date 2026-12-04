function normalizeNeonHostname(connectionUrl: string): string {
  return new URL(connectionUrl).hostname.toLowerCase().replace("-pooler.", ".");
}

/** Treat pooled and direct URLs for the same Neon branch as one endpoint. */
export function sameNeonEndpoint(firstUrl: string, secondUrl: string): boolean {
  return normalizeNeonHostname(firstUrl) === normalizeNeonHostname(secondUrl);
}
