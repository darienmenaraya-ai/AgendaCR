import { z } from "zod";

export const createAppointmentSchema = z.strictObject({
  businessId: z.uuid(),
  serviceId: z.uuid(),
  staffId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  expectedTotalPriceCrc: z.coerce.number().int().min(0).max(10_000_000),
  promotionCode: z
    .string()
    .trim()
    .max(32)
    .transform((value) => (value ? value.toUpperCase() : null))
    .optional(),
  notes: z
    .string()
    .trim()
    .max(500, "La nota no puede superar 500 caracteres.")
    .optional()
    .transform((value) => value || null),
});

export const updateAppointmentStatusSchema = z.strictObject({
  appointmentId: z.uuid(),
  status: z.enum(["confirmed", "cancelled", "completed", "no_show"]),
});

export const cancelMyAppointmentSchema = z.strictObject({
  appointmentId: z.uuid(),
});

export const rescheduleMyAppointmentSchema = z.strictObject({
  appointmentId: z.uuid(),
  staffId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
});
