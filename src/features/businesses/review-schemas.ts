import { z } from "zod";

export const createBusinessReviewSchema = z.strictObject({
  appointmentId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(1000, "El comentario no puede superar 1000 caracteres.")
    .optional()
    .transform((value) => value || null),
});
