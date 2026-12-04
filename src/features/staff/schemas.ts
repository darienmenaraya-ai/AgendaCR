import { z } from "zod";

export const createStaffInvitationSchema = z.strictObject({
  businessId: z.uuid(),
  email: z.email("Escribe un correo electrónico válido."),
});

export const revokeStaffInvitationSchema = z.strictObject({
  businessId: z.uuid(),
  invitationId: z.uuid(),
});

export const acceptStaffInvitationSchema = z.strictObject({
  token: z
    .string()
    .min(32)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/),
});

export const updateStaffServiceSchema = z.strictObject({
  businessId: z.uuid(),
  staffId: z.uuid(),
  serviceId: z.uuid(),
  assigned: z.enum(["true", "false"]),
});
