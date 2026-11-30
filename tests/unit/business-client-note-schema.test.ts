import { describe, expect, it } from "vitest";

import { updateBusinessClientNoteSchema } from "../../src/features/businesses/client-note-schema";

describe("updateBusinessClientNoteSchema", () => {
  const identifiers = {
    businessId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f4",
    clientId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f5",
  };

  it("trims a private note and accepts an empty value to delete it", () => {
    expect(
      updateBusinessClientNoteSchema.safeParse({
        ...identifiers,
        note: "  Prefiere una cita temprano.  ",
      }),
    ).toMatchObject({
      success: true,
      data: { note: "Prefiere una cita temprano." },
    });
    expect(
      updateBusinessClientNoteSchema.safeParse({ ...identifiers, note: "   " }),
    ).toMatchObject({ success: true, data: { note: null } });
  });

  it("rejects notes longer than 1000 characters", () => {
    expect(
      updateBusinessClientNoteSchema.safeParse({
        ...identifiers,
        note: "x".repeat(1001),
      }).success,
    ).toBe(false);
  });
});
