const DEFAULT_CALLBACK_URL = "/inicio";

export function getSafeCallbackURL(
  searchParams: URLSearchParams,
  origin: string,
): string {
  const callbackURLs = searchParams.getAll("callbackURL");
  if (callbackURLs.length !== 1) return DEFAULT_CALLBACK_URL;

  const [candidate] = callbackURLs;
  if (
    !candidate ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\")
  ) {
    return DEFAULT_CALLBACK_URL;
  }

  try {
    const url = new URL(candidate, origin);
    if (url.origin !== origin) return DEFAULT_CALLBACK_URL;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_CALLBACK_URL;
  }
}
