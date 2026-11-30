import { describe, expect, it } from "vitest";

import { createBusinessReviewSchema } from "../../src/features/businesses/review-schemas";

describe("createBusinessReviewSchema", () => {
  it("accepts a verified review with an optional trimmed comment", () => {
    const result = createBusinessReviewSchema.safeParse({
      appointmentId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f4",
      rating: "4",
      comment: "  Muy buena atención.  ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.rating).toBe(4);
      expect(result.data.comment).toBe("Muy buena atención.");
    }
  });

  it("rejects ratings outside 1–5 and comments over 1000 characters", () => {
    const base = {
      appointmentId: "018f6f6a-8bc1-7c42-9a42-7e03fc9a26f4",
      comment: "",
    };

    expect(
      createBusinessReviewSchema.safeParse({ ...base, rating: "0" }).success,
    ).toBe(false);
    expect(
      createBusinessReviewSchema.safeParse({
        ...base,
        rating: "5",
        comment: "x".repeat(1001),
      }).success,
    ).toBe(false);
  });
});
