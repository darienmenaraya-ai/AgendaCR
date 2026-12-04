import { describe, expect, it } from "vitest";

import { enforceSessionRevocationOnPasswordChange } from "../../src/lib/auth-security";

describe("enforceSessionRevocationOnPasswordChange", () => {
  it("overrides a client request that tries to keep other sessions active", () => {
    expect(
      enforceSessionRevocationOnPasswordChange({
        currentPassword: "current",
        newPassword: "new",
        revokeOtherSessions: false,
      }),
    ).toEqual({
      currentPassword: "current",
      newPassword: "new",
      revokeOtherSessions: true,
    });
  });

  it("preserves the rest of the request body", () => {
    expect(
      enforceSessionRevocationOnPasswordChange({
        newPassword: "new",
        metadata: { source: "settings" },
      }),
    ).toEqual({
      newPassword: "new",
      metadata: { source: "settings" },
      revokeOtherSessions: true,
    });
  });

  it("leaves malformed bodies for Better Auth's schema validation", () => {
    expect(enforceSessionRevocationOnPasswordChange(null)).toBeNull();
    expect(enforceSessionRevocationOnPasswordChange([])).toEqual([]);
    expect(enforceSessionRevocationOnPasswordChange("invalid")).toBe("invalid");
  });
});
