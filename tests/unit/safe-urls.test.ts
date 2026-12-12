import { describe, expect, it } from "vitest";

import { getWhatsAppUrl } from "../../src/lib/business-links";
import { getSafeMailtoHref } from "../../src/lib/safe-mailto";
import { getSafeCallbackURL } from "../../src/lib/safe-callback-url";

describe("callback URLs", () => {
  const origin = "https://agendacr.example";

  it("conserva rutas internas con query y fragmento", () => {
    const params = new URLSearchParams({
      callbackURL: "/invitaciones/token?paso=1#aceptar",
    });

    expect(getSafeCallbackURL(params, origin)).toBe(
      "/invitaciones/token?paso=1#aceptar",
    );
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", ""])(
    "usa la ruta por defecto para un callback inválido: %s",
    (candidate) => {
      expect(
        getSafeCallbackURL(
          new URLSearchParams({ callbackURL: candidate }),
          origin,
        ),
      ).toBe("/inicio");
    },
  );

  it("usa la ruta por defecto si callbackURL aparece más de una vez", () => {
    const params = new URLSearchParams();
    params.append("callbackURL", "/favoritos");
    params.append("callbackURL", "https://evil.example");

    expect(getSafeCallbackURL(params, origin)).toBe("/inicio");
  });

  it("usa la ruta por defecto cuando callbackURL no se proporciona", () => {
    expect(getSafeCallbackURL(new URLSearchParams(), origin)).toBe("/inicio");
  });
});

describe("enlaces de WhatsApp", () => {
  it("normaliza un número local de Costa Rica a la URL fija de wa.me", () => {
    expect(getWhatsAppUrl("8888-1234")).toBe("https://wa.me/50688881234");
  });

  it("acepta el prefijo 506 ya incluido", () => {
    expect(getWhatsAppUrl("+506 8888-1234")).toBe("https://wa.me/50688881234");
  });

  it.each([null, "", "1234", "12345678901", "18005550123"])(
    "no genera enlace para un número fuera del formato de Costa Rica: %s",
    (phone) => {
      expect(getWhatsAppUrl(phone)).toBeNull();
    },
  );
});

describe("enlaces de correo", () => {
  it("conserva direcciones válidas y codifica el segmento local", () => {
    expect(getSafeMailtoHref("Cliente+agenda@example.com")).toBe(
      "mailto:Cliente%2Bagenda@example.com",
    );
  });

  it.each([
    "not-an-email",
    "client@example.com?bcc=attacker@example.net",
    "client%0d%0a@example.com",
    "client@example.com\r\nBcc: attacker@example.net",
    "mailto:attacker@example.com",
  ])("no crea mailto para una entrada inválida: %s", (email) => {
    expect(getSafeMailtoHref(email)).toBeNull();
  });
});
