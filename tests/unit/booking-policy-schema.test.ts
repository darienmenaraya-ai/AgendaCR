import { describe, expect, it } from "vitest";

import { bookingPolicySchema } from "../../src/features/businesses/booking-policy-schema";

describe("bookingPolicySchema", () => {
  it("accepts supported policy ranges and parses form values", () => {
    expect(
      bookingPolicySchema.parse({
        minimumBookingNoticeMinutes: "0",
        maximumBookingAdvanceDays: "180",
        cancellationWindowHours: "720",
      }),
    ).toEqual({
      minimumBookingNoticeMinutes: 0,
      maximumBookingAdvanceDays: 180,
      cancellationWindowHours: 720,
    });
  });

  it("rejects negative and out-of-range policy values", () => {
    expect(
      bookingPolicySchema.safeParse({
        minimumBookingNoticeMinutes: "-1",
        maximumBookingAdvanceDays: "1",
        cancellationWindowHours: "2",
      }).success,
    ).toBe(false);
    expect(
      bookingPolicySchema.safeParse({
        minimumBookingNoticeMinutes: "10081",
        maximumBookingAdvanceDays: "181",
        cancellationWindowHours: "721",
      }).success,
    ).toBe(false);
  });
});
