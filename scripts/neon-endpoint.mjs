function normalizeNeonHostname(connectionUrl) {
  return new URL(connectionUrl).hostname.toLowerCase().replace("-pooler.", ".");
}

/** Treat pooled and direct URLs for the same Neon branch as one endpoint. */
export function sameNeonEndpoint(firstUrl, secondUrl) {
  return normalizeNeonHostname(firstUrl) === normalizeNeonHostname(secondUrl);
}
