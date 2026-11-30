import { describe, expect, it } from "vitest";

import { joinWaitlistSchema } from "../../src/features/waitlist/schemas";

describe("joinWaitlistSchema", () => {
  it("accepts a valid date and identifiers", () => {
    expect(
      joinWaitlistSchema.safeParse({
        businessId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f4",
        serviceId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f5",
        preferredDate: "2026-12-01",
      }).success,
    ).toBe(true);
  });

  it("rejects invalid IDs and malformed calendar dates", () => {
    expect(
      joinWaitlistSchema.safeParse({
        businessId: "not-an-id",
        serviceId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f5",
        preferredDate: "2026-02-30",
      }).success,
    ).toBe(false);
  });
});
