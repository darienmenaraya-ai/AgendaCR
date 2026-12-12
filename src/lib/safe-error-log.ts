const SAFE_ERROR_CODE_PATTERN = /^[A-Z0-9_.-]{1,32}$/i;

function getSafeErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return undefined;
  }

  const code = error.code;
  return typeof code === "string" && SAFE_ERROR_CODE_PATTERN.test(code)
    ? code
    : undefined;
}

export function logServerError(context: string, error: unknown): void {
  const details = {
    type: error instanceof Error ? "Error" : "UnknownError",
    ...(getSafeErrorCode(error) ? { code: getSafeErrorCode(error) } : {}),
  };

  console.error(context, details);
}
