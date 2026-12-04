export function getWhatsAppUrl(phone: string | null): string | null {
  const digits = phone?.replace(/\D/g, "") ?? "";
  const number =
    digits.length === 8
      ? `506${digits}`
      : digits.length === 11 && digits.startsWith("506")
        ? digits
        : null;

  return number ? `https://wa.me/${number}` : null;
}
