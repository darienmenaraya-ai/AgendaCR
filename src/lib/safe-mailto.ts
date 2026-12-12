import { z } from "zod";

const mailtoAddressSchema = z
  .email()
  .max(254)
  .refine((value) => !/[/?#\\,;:%\u0000-\u001f\u007f]/.test(value));

export function getSafeMailtoHref(email: string): string | null {
  const normalized = email.trim();
  const parsed = mailtoAddressSchema.safeParse(normalized);
  if (!parsed.success) return null;

  const [localPart, domain] = normalized.split("@");
  if (!localPart || !domain) return null;

  return `mailto:${encodeURIComponent(localPart)}@${domain.toLowerCase()}`;
}
