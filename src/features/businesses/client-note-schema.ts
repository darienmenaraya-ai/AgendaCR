import { z } from "zod";

export const updateBusinessClientNoteSchema = z.object({
  businessId: z.uuid(),
  clientId: z.uuid(),
  note: z
    .string()
    .trim()
    .max(1000, "La nota no puede superar 1000 caracteres.")
    .optional()
    .transform((value) => value || null),
});
