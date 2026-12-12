import { describe, expect, it } from "vitest";

import { assistantRequestSchema } from "../../src/features/ai-assistant/schemas";
import { appointmentCalendarQuerySchema } from "../../src/features/appointments/calendar-schemas";
import { createAppointmentSchema } from "../../src/features/appointments/schemas";
import { weeklyScheduleSchema } from "../../src/features/working-hours/schemas";

const businessId = "00000000-0000-4000-8000-000000000001";
const serviceId = "00000000-0000-4000-8000-000000000002";
const staffId = "00000000-0000-4000-8000-000000000003";

describe("esquemas estrictos para entradas externas", () => {
  it("rechaza campos inesperados en la creación de citas", () => {
    const result = createAppointmentSchema.safeParse({
      businessId,
      serviceId,
      staffId,
      startsAt: "2026-12-04T18:00:00.000Z",
      expectedTotalPriceCrc: "5000",
      ownerId: "attacker-controlled",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza campos inesperados incluso dentro de mensajes del asistente", () => {
    const result = assistantRequestSchema.safeParse({
      businessId,
      serviceId,
      date: "2026-12-04",
      messages: [{ role: "user", text: "¿Qué horarios hay?", system: true }],
    });

    expect(result.success).toBe(false);
  });

  it("rechaza parámetros desconocidos en consultas del calendario", () => {
    const result = appointmentCalendarQuerySchema.safeParse({
      businessId,
      start: "2026-12-04T00:00:00.000Z",
      end: "2026-12-05T00:00:00.000Z",
      staffId,
      includePrivateData: "true",
    });

    expect(result.success).toBe(false);
  });

  it("rechaza campos inesperados en horarios y dentro de cada día", () => {
    const result = weeklyScheduleSchema.safeParse({
      businessId,
      staffId,
      isOwner: true,
      days: Array.from({ length: 7 }, (_, weekday) => ({
        weekday,
        isOpen: true,
        startTime: "09:00",
        endTime: "17:00",
        ownerId: "attacker-controlled",
      })),
    });

    expect(result.success).toBe(false);
  });
});
