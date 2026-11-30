import { z } from "zod";

export const joinWaitlistSchema = z.object({
  businessId: z.uuid(),
  serviceId: z.uuid(),
  preferredDate: z.iso.date(),
});

export const cancelWaitlistEntrySchema = z.object({
  entryId: z.uuid(),
});
