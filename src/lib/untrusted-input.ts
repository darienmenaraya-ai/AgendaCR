export function readFormData(
  formData: FormData,
  allowedKeys?: ReadonlySet<string>,
): Record<string, string> | null {
  const seenKeys = new Set<string>();
  const entries: [string, string][] = [];
  const userEntries = Array.from(formData.entries()).filter(
    ([key]) => !key.startsWith("$ACTION_"),
  );
  for (const [key, value] of userEntries) {
    if (
      typeof value !== "string" ||
      seenKeys.has(key) ||
      (allowedKeys && !allowedKeys.has(key))
    ) {
      return null;
    }
    seenKeys.add(key);
    entries.push([key, value]);
  }

  return Object.fromEntries(entries);
}

export function readSearchParams(
  searchParams: URLSearchParams,
): Record<string, string> | null {
  const entries = Array.from(searchParams.entries());
  if (new Set(entries.map(([key]) => key)).size !== entries.length) {
    return null;
  }

  return Object.fromEntries(entries);
}
