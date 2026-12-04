import { describe, expect, it } from "vitest";

import { canRequestBusinessAppointment } from "../../src/features/appointments/booking-authorization";

describe("canRequestBusinessAppointment", () => {
  it("rejects the business owner", () => {
    expect(
      canRequestBusinessAppointment({
        userId: "owner-id",
        businessOwnerId: "owner-id",
        isActiveStaffMember: true,
      }),
    ).toBe(false);
  });

  it("rejects an active professional in the business", () => {
    expect(
      canRequestBusinessAppointment({
        userId: "staff-id",
        businessOwnerId: "owner-id",
        isActiveStaffMember: true,
      }),
    ).toBe(false);
  });

  it("allows a customer who does not manage or work at the business", () => {
    expect(
      canRequestBusinessAppointment({
        userId: "client-id",
        businessOwnerId: "owner-id",
        isActiveStaffMember: false,
      }),
    ).toBe(true);
  });
});
