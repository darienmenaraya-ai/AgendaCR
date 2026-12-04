import { z } from "zod";

export const bookingPolicySchema = z.strictObject({
  minimumBookingNoticeMinutes: z.coerce
    .number()
    .int()
    .min(0, "La anticipación no puede ser negativa.")
    .max(10080, "La anticipación máxima es de 7 días."),
  cancellationWindowHours: z.coerce
    .number()
    .int()
    .min(0, "El plazo de cancelación no puede ser negativo.")
    .max(720, "El plazo máximo de cancelación es de 30 días."),
});
