import { randomUUID } from "node:crypto";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { relations } from "../../src/db/schema";

function getTestDatabaseUrl(): string {
  const testUrl = process.env.DATABASE_TEST_URL;
  if (!testUrl) {
    throw new Error(
      "Configura DATABASE_TEST_URL en .env.local con una rama aislada de Neon antes de ejecutar npm run test:db.",
    );
  }

  const appUrl = process.env.DATABASE_URL;
  if (
    appUrl &&
    new URL(testUrl).hostname.replace("-pooler", "") ===
      new URL(appUrl).hostname.replace("-pooler", "")
  ) {
    throw new Error(
      "DATABASE_TEST_URL apunta a la misma rama que DATABASE_URL. Usa una rama de prueba aislada.",
    );
  }

  return testUrl;
}

const sql = neon(getTestDatabaseUrl());
const testDb = drizzle({ client: sql, relations });
const ownerId = randomUUID();
const otherOwnerId = randomUUID();
const clientId = randomUUID();
const businessId = randomUUID();
const otherBusinessId = randomUUID();
const staffId = randomUUID();
const otherStaffId = randomUUID();
const serviceId = randomUUID();
const otherServiceId = randomUUID();
const appointmentId = randomUUID();
const otherAppointmentId = randomUUID();
const uniqueSuffix = randomUUID();

let activeUserId: string | null = null;
let getCalendarEvents: typeof import("../../src/app/api/appointments/calendar/route").GET;
let cancelMyAppointment: typeof import("../../src/features/appointments/actions").cancelMyAppointmentAction;
let updateAppointmentStatus: typeof import("../../src/features/appointments/actions").updateAppointmentStatusAction;

function calendarRequest(
  requestedBusinessId: string,
  requestedStaffId?: string,
) {
  const url = new URL("https://agendacr.example/api/appointments/calendar");
  url.searchParams.set("businessId", requestedBusinessId);
  url.searchParams.set("start", new Date(Date.now() - 60_000).toISOString());
  url.searchParams.set(
    "end",
    new Date(Date.now() + 5 * 60 * 60_000).toISOString(),
  );
  if (requestedStaffId) url.searchParams.set("staffId", requestedStaffId);
  return new Request(url);
}

describe("autorización de la API del calendario", () => {
  beforeAll(async () => {
    vi.doMock("@/db", () => ({ db: testDb }));
    vi.doMock("@/lib/auth", () => ({
      auth: {
        api: {
          getSession: async () =>
            activeUserId ? { user: { id: activeUserId } } : null,
        },
      },
    }));
    vi.doMock("@/lib/rate-limit", () => ({
      checkRateLimit: async () => ({ allowed: true, retryAfterSeconds: 0 }),
    }));
    vi.doMock("@/lib/email", () => ({
      sendAppointmentRequestNotifications: async () => undefined,
      sendAppointmentRescheduledNotifications: async () => undefined,
      sendAppointmentStatusNotification: async () => undefined,
      sendClientCancellationNotification: async () => undefined,
    }));
    vi.doMock("@/features/waitlist/notifications", () => ({
      notifyWaitlistForReleasedSlot: async () => undefined,
    }));
    vi.doMock("next/cache", () => ({ revalidatePath: () => undefined }));
    vi.doMock("next/headers", () => ({ headers: async () => new Headers() }));
    vi.doMock("next/server", () => ({ connection: async () => undefined }));

    ({ GET: getCalendarEvents } =
      await import("../../src/app/api/appointments/calendar/route"));
    ({
      cancelMyAppointmentAction: cancelMyAppointment,
      updateAppointmentStatusAction: updateAppointmentStatus,
    } = await import("../../src/features/appointments/actions"));

    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Calendar owner', ${`calendar-owner-${uniqueSuffix}@example.test`}),
        (${otherOwnerId}, 'Other calendar owner', ${`calendar-other-owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Calendar client', ${`calendar-client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES
        (${businessId}, ${ownerId}, 'Calendar business', ${`calendar-${uniqueSuffix}`}),
        (${otherBusinessId}, ${otherOwnerId}, 'Other calendar business', ${`calendar-other-${uniqueSuffix}`})
    `;
    await sql`
      INSERT INTO services (id, business_id, name, duration_minutes, price_crc)
      VALUES
        (${serviceId}, ${businessId}, 'Calendar service', 30, 7000),
        (${otherServiceId}, ${otherBusinessId}, 'Other calendar service', 30, 9000)
    `;
    await sql`
      INSERT INTO staff (id, business_id, user_id, display_name)
      VALUES
        (${staffId}, ${businessId}, ${ownerId}, 'Calendar professional'),
        (${otherStaffId}, ${otherBusinessId}, ${otherOwnerId}, 'Other professional')
    `;
    await sql`
      INSERT INTO staff_services (staff_id, service_id, business_id)
      VALUES
        (${staffId}, ${serviceId}, ${businessId}),
        (${otherStaffId}, ${otherServiceId}, ${otherBusinessId})
    `;
    await sql`
      INSERT INTO appointments (
        id, business_id, staff_id, service_id, client_id, starts_at, ends_at,
        status, notes
      ) VALUES
        (${appointmentId}, ${businessId}, ${staffId}, ${serviceId}, ${clientId}, now() + interval '1 hour', now() + interval '90 minutes', 'confirmed', 'Private note A'),
        (${otherAppointmentId}, ${otherBusinessId}, ${otherStaffId}, ${otherServiceId}, ${clientId}, now() + interval '1 hour', now() + interval '90 minutes', 'confirmed', 'Private note B')
    `;
  });

  afterAll(async () => {
    activeUserId = null;
    await sql`DELETE FROM appointments WHERE id IN (${appointmentId}, ${otherAppointmentId})`;
    await sql`DELETE FROM staff_services WHERE staff_id IN (${staffId}, ${otherStaffId})`;
    await sql`DELETE FROM services WHERE id IN (${serviceId}, ${otherServiceId})`;
    await sql`DELETE FROM staff WHERE id IN (${staffId}, ${otherStaffId})`;
    await sql`DELETE FROM businesses WHERE id IN (${businessId}, ${otherBusinessId})`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${otherOwnerId}, ${clientId})`;
    vi.doUnmock("@/db");
    vi.doUnmock("@/lib/auth");
    vi.doUnmock("@/lib/rate-limit");
    vi.doUnmock("@/lib/email");
    vi.doUnmock("@/features/waitlist/notifications");
    vi.doUnmock("next/cache");
    vi.doUnmock("next/headers");
    vi.doUnmock("next/server");
  });

  it("rechaza el calendario sin sesión", async () => {
    activeUserId = null;

    const response = await getCalendarEvents(calendarRequest(businessId));

    expect(response.status).toBe(401);
  });

  it("permite al propietario ver sus citas, pero no las de otro negocio", async () => {
    activeUserId = ownerId;

    const ownResponse = await getCalendarEvents(calendarRequest(businessId));
    const ownAppointments: { id: string; notes: string | null }[] =
      await ownResponse.json();
    expect(ownResponse.status).toBe(200);
    expect(ownAppointments.map(({ id }) => id)).toEqual([appointmentId]);
    expect(ownAppointments[0]?.notes).toBe("Private note A");

    const otherResponse = await getCalendarEvents(
      calendarRequest(otherBusinessId),
    );
    expect(otherResponse.status).toBe(404);
  });

  it("permite a un profesional consultar su agenda y rechaza el ID de otra agenda", async () => {
    activeUserId = otherOwnerId;

    const ownResponse = await getCalendarEvents(
      calendarRequest(otherBusinessId, otherStaffId),
    );
    const ownAppointments: { id: string }[] = await ownResponse.json();
    expect(ownResponse.status).toBe(200);
    expect(ownAppointments.map(({ id }) => id)).toEqual([otherAppointmentId]);

    const foreignResponse = await getCalendarEvents(
      calendarRequest(businessId, staffId),
    );
    expect(foreignResponse.status).toBe(404);
  });

  it("no permite que un cliente consulte un calendario privado", async () => {
    activeUserId = clientId;

    const response = await getCalendarEvents(calendarRequest(businessId));

    expect(response.status).toBe(404);
  });

  it("no permite que un cliente cancele una cita ajena modificando su ID", async () => {
    activeUserId = otherOwnerId;
    const formData = new FormData();
    formData.set("appointmentId", appointmentId);

    const result = await cancelMyAppointment(
      { error: null, success: null },
      formData,
    );
    const [appointment] = await sql`
      SELECT status FROM appointments WHERE id = ${appointmentId}
    `;

    expect(result.success).toBeNull();
    expect(result.error).toContain(
      "No encontramos una cita que puedas cancelar",
    );
    expect(appointment.status).toBe("confirmed");
  });

  it("no permite que el propietario de otro negocio cambie una cita ajena", async () => {
    activeUserId = otherOwnerId;
    const formData = new FormData();
    formData.set("appointmentId", appointmentId);
    formData.set("status", "cancelled");

    const result = await updateAppointmentStatus(
      { error: null, success: null },
      formData,
    );
    const [appointment] = await sql`
      SELECT status FROM appointments WHERE id = ${appointmentId}
    `;

    expect(result.success).toBeNull();
    expect(result.error).toContain("no pertenece a tu negocio");
    expect(appointment.status).toBe("confirmed");
  });
});
