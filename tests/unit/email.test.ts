import { afterEach, describe, expect, it, vi } from "vitest";

import {
  sendAppointmentRequestNotifications,
  sendEmailVerificationNotification,
} from "../../src/lib/email";

const appointmentRequest = {
  appointmentId: "98bb78ec-3450-43e5-840e-f7c318a1187b",
  businessName: "Barbería <Central>",
  businessOwnerEmail: "owner@example.com",
  clientName: "<script>alert('x')</script>",
  clientEmail: "client@example.com",
  professionalName: "María",
  serviceName: "Corte clásico",
  startsAt: new Date("2026-12-01T16:30:00.000Z"),
  timeZone: "America/Costa_Rica",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("sendAppointmentRequestNotifications", () => {
  it("sends separate, escaped messages with idempotency keys", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "AgendaCR <citas@example.com>");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ id: "email-id" })));
    vi.stubGlobal("fetch", fetchMock);

    await sendAppointmentRequestNotifications(appointmentRequest);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const clientCall = fetchMock.mock.calls[0];
    expect(clientCall).toBeDefined();
    const requestInit = clientCall?.[1];
    expect(requestInit?.headers).toMatchObject({
      Authorization: "Bearer re_test_key",
      "Idempotency-Key": `appointment/${appointmentRequest.appointmentId}/request/client`,
    });
    const body = JSON.parse(String(requestInit?.body)) as {
      to: string[];
      html: string;
      text: string;
      subject: string;
    };
    expect(body.to).toEqual([appointmentRequest.clientEmail]);
    expect(body.html).toContain(
      "&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;",
    );
    expect(body.html).not.toContain("<script>");
    expect(body.text).toContain("Fecha y hora:");
    expect(body.subject).not.toMatch(/[\r\n]/);
  });

  it("skips delivery when Resend is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      sendAppointmentRequestNotifications(appointmentRequest),
    ).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("quita saltos de línea de los asuntos que incluyen datos del negocio", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "AgendaCR <citas@example.com>");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ id: "email-id" })));
    vi.stubGlobal("fetch", fetchMock);

    await sendAppointmentRequestNotifications({
      ...appointmentRequest,
      businessName: "Barbería\r\nBcc: victim@example.com",
    });

    const requestInit = fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(String(requestInit?.body)) as { subject: string };
    expect(body.subject).not.toMatch(/[\r\n]/);
    expect(body.subject).toContain("Barbería Bcc: victim@example.com");
  });

  it("keeps booking notifications from failing the reservation action", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "AgendaCR <citas@example.com>");
    vi.stubEnv("BETTER_AUTH_URL", "https://agenda.example");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("provider unavailable"));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(
      sendAppointmentRequestNotifications(appointmentRequest),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("sendEmailVerificationNotification", () => {
  it("sends a verification link through Resend", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "AgendaCR <citas@example.com>");
    vi.stubEnv("BETTER_AUTH_URL", "https://agenda.example");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ id: "email-id" })));
    vi.stubGlobal("fetch", fetchMock);
    const verificationUrl =
      "https://agenda.example/verify-email?token=secret&callbackURL=%2Finicio";

    await expect(
      sendEmailVerificationNotification({
        to: "client@example.com",
        userName: "María",
        verificationUrl,
      }),
    ).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledOnce();
    const requestInit = fetchMock.mock.calls[0]?.[1];
    expect(requestInit?.headers).toMatchObject({
      Authorization: "Bearer re_test_key",
      "Idempotency-Key": expect.stringMatching(/^auth\/email-verification\//),
    });
    const body = JSON.parse(String(requestInit?.body)) as {
      to: string[];
      html: string;
      text: string;
    };
    expect(body.to).toEqual(["client@example.com"]);
    expect(body.html).toContain(
      'href="https://agenda.example/verify-email?token=secret&amp;callbackURL=%2Finicio"',
    );
    expect(body.text).toContain(verificationUrl);
    expect(body.text).toContain("Este enlace vence en una hora.");
  });

  it.each([
    "javascript:alert('xss')",
    "https://evil.example/verify?token=attacker",
    "//evil.example/verify?token=attacker",
  ])("no crea enlaces HTML hacia una URL no confiable: %s", async (url) => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "AgendaCR <citas@example.com>");
    vi.stubEnv("BETTER_AUTH_URL", "https://agenda.example");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ id: "email-id" })));
    vi.stubGlobal("fetch", fetchMock);

    await sendEmailVerificationNotification({
      to: "client@example.com",
      userName: "Cliente",
      verificationUrl: url,
    });

    const requestInit = fetchMock.mock.calls[0]?.[1];
    const body = JSON.parse(String(requestInit?.body)) as {
      html: string;
      text: string;
    };
    expect(body.html).not.toMatch(
      /href="(?:javascript:|https?:)?\/\/evil\.example/i,
    );
    expect(body.html).not.toContain('href="javascript:');
    expect(body.html).not.toContain("evil.example");
    expect(body.text).not.toContain("evil.example");
    expect(body.text).not.toContain("javascript:");
    expect(body.html).toContain("Enlace no disponible");
  });
});
