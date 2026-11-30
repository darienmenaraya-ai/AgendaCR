import type { PromotionDiscountType } from "@/features/promotions/schemas";

export function calculatePromotionDiscount({
  priceCrc,
  discountType,
  discountValue,
}: {
  priceCrc: number;
  discountType: PromotionDiscountType;
  discountValue: number;
}): { discountCrc: number; totalPriceCrc: number } {
  const requestedDiscount =
    discountType === "percentage"
      ? Math.floor((priceCrc * discountValue) / 100)
      : discountValue;
  const discountCrc = Math.min(priceCrc, requestedDiscount);

  return {
    discountCrc,
    totalPriceCrc: priceCrc - discountCrc,
  };
}

export function isPromotionValidOnDate({
  date,
  startsOn,
  endsOn,
}: {
  date: string;
  startsOn: string | null;
  endsOn: string | null;
}): boolean {
  return (!startsOn || date >= startsOn) && (!endsOn || date <= endsOn);
}
