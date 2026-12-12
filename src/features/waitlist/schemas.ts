import { z } from "zod";

export const joinWaitlistSchema = z.strictObject({
  businessId: z.uuid(),
  serviceId: z.uuid(),
  preferredDate: z.iso.date(),
});

export const cancelWaitlistEntrySchema = z.strictObject({
  entryId: z.uuid(),
});
