import { describe, expect, it } from "vitest";

import {
  calculatePromotionDiscount,
  isPromotionValidOnDate,
} from "../../src/features/promotions/discounts";
import { promotionFormSchema } from "../../src/features/promotions/schemas";
import { createAppointmentSchema } from "../../src/features/appointments/schemas";

describe("promotion discounts", () => {
  it("rounds percentage discounts down to whole colones", () => {
    expect(
      calculatePromotionDiscount({
        priceCrc: 5_555,
        discountType: "percentage",
        discountValue: 15,
      }),
    ).toEqual({ discountCrc: 833, totalPriceCrc: 4_722 });
  });

  it("caps a fixed discount at the service price", () => {
    expect(
      calculatePromotionDiscount({
        priceCrc: 2_000,
        discountType: "fixed",
        discountValue: 5_000,
      }),
    ).toEqual({ discountCrc: 2_000, totalPriceCrc: 0 });
  });

  it("checks the validity range inclusively", () => {
    expect(
      isPromotionValidOnDate({
        date: "2026-11-30",
        startsOn: "2026-11-30",
        endsOn: "2026-12-01",
      }),
    ).toBe(true);
    expect(
      isPromotionValidOnDate({
        date: "2026-12-02",
        startsOn: null,
        endsOn: "2026-12-01",
      }),
    ).toBe(false);
  });

  it("normalizes codes and rejects invalid discount ranges or dates", () => {
    const base = {
      businessId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f4",
      code: "  buenfin-20 ",
      discountType: "percentage",
      discountValue: "20",
      startsOn: "2026-11-30",
      endsOn: "2026-12-01",
    };
    expect(promotionFormSchema.parse(base)).toMatchObject({
      code: "BUENFIN-20",
      discountValue: 20,
    });
    expect(
      promotionFormSchema.safeParse({ ...base, discountValue: "101" }).success,
    ).toBe(false);
    expect(
      promotionFormSchema.safeParse({
        ...base,
        startsOn: "2026-12-02",
        endsOn: "2026-12-01",
      }).success,
    ).toBe(false);
  });

  it("requires a nonnegative quoted total when a client submits a booking", () => {
    const booking = {
      businessId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f4",
      serviceId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f5",
      staffId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f6",
      startsAt: "2026-12-01T14:00:00Z",
      expectedTotalPriceCrc: "4000",
      promotionCode: "SAVE20",
    };
    expect(createAppointmentSchema.parse(booking)).toMatchObject({
      expectedTotalPriceCrc: 4000,
      promotionCode: "SAVE20",
    });
    expect(
      createAppointmentSchema.safeParse({
        ...booking,
        expectedTotalPriceCrc: "-1",
      }).success,
    ).toBe(false);
  });
});
