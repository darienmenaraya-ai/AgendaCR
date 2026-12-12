import { z } from "zod";

export const promotionFormSchema = z
  .strictObject({
    businessId: z.uuid(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "El código debe tener al menos 3 caracteres.")
      .max(32, "El código no puede superar 32 caracteres.")
      .regex(/^[A-Z0-9-]+$/, "Usa solo letras, números y guiones."),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: z.coerce
      .number()
      .int("El descuento debe ser un número entero.")
      .min(1, "El descuento debe ser mayor que cero.")
      .max(10_000_000, "El descuento supera el máximo permitido."),
    startsOn: z
      .union([z.literal(""), z.iso.date()])
      .transform((value) => (value ? value : null)),
    endsOn: z
      .union([z.literal(""), z.iso.date()])
      .transform((value) => (value ? value : null)),
  })
  .superRefine((promotion, context) => {
    if (
      promotion.discountType === "percentage" &&
      promotion.discountValue > 100
    ) {
      context.addIssue({
        code: "custom",
        message: "El descuento porcentual no puede superar el 100 %.",
        path: ["discountValue"],
      });
    }
    if (
      promotion.startsOn &&
      promotion.endsOn &&
      promotion.startsOn > promotion.endsOn
    ) {
      context.addIssue({
        code: "custom",
        message: "La fecha final debe ser igual o posterior a la inicial.",
        path: ["endsOn"],
      });
    }
  });

export const updatePromotionStatusSchema = z.strictObject({
  promotionId: z.uuid(),
  active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const validatePromotionSchema = z.strictObject({
  businessId: z.uuid(),
  serviceId: z.uuid(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(32)
    .regex(/^[A-Z0-9-]+$/),
});

export type PromotionDiscountType = "percentage" | "fixed";

export type PromotionQuote = {
  businessId: string;
  serviceId: string;
  code: string;
  originalPriceCrc: number;
  discountCrc: number;
  totalPriceCrc: number;
};

export type PromotionValidationState = {
  error: string | null;
  quote: PromotionQuote | null;
};
