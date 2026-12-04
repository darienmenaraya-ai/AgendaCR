/**
 * Better Auth lets callers choose whether changing a password revokes other
 * sessions. AgendaCR enforces revocation server-side for this endpoint.
 */
export function enforceSessionRevocationOnPasswordChange(
  body: unknown,
): unknown {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return body;
  }

  return { ...body, revokeOtherSessions: true };
}
