import { z } from "zod";

export const bookingPolicySchema = z.strictObject({
  minimumBookingNoticeMinutes: z.coerce
    .number()
    .int()
    .min(0, "La anticipación no puede ser negativa.")
    .max(10080, "La anticipación máxima es de 7 días."),
  maximumBookingAdvanceDays: z.coerce
    .number()
    .int()
    .min(1, "El plazo debe ser de al menos 1 día.")
    .max(180, "El máximo permitido es de 180 días."),
  cancellationWindowHours: z.coerce
    .number()
    .int()
    .min(0, "El plazo de cancelación no puede ser negativo.")
    .max(720, "El plazo máximo de cancelación es de 30 días."),
});
