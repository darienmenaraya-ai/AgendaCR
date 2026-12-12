import { randomUUID } from "node:crypto";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { afterAll, describe, expect, it, vi } from "vitest";

import { relations } from "../../src/db/schema";
import { getBusinessDashboardMetrics } from "../../src/features/dashboard/queries";

vi.mock("../../src/db", () => ({ db: {} }));

function getTestDatabaseUrl(): string {
  const testUrl = process.env.DATABASE_TEST_URL;
  if (!testUrl) {
    throw new Error(
      "Configura DATABASE_TEST_URL en .env.local con una rama aislada de Neon antes de ejecutar esta prueba.",
    );
  }

  const appUrl = process.env.DATABASE_URL;
  if (
    appUrl &&
    new URL(testUrl).hostname.replace("-pooler", "") ===
      new URL(appUrl).hostname.replace("-pooler", "")
  ) {
    throw new Error(
      "DATABASE_TEST_URL apunta a la misma rama que DATABASE_URL. Usa una rama aislada.",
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

describe("métricas del dashboard por propietario", () => {
  afterAll(async () => {
    await sql`
      DELETE FROM appointments
      WHERE id IN (${appointmentId}, ${otherAppointmentId})
    `;
    await sql`
      DELETE FROM businesses WHERE id IN (${businessId}, ${otherBusinessId})
    `;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${otherOwnerId}, ${clientId})`;
  });

  it("no incluye métricas de negocios de otros propietarios aunque compartan la agenda del cliente", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Metrics owner', ${`metrics-owner-${uniqueSuffix}@example.test`}),
        (${otherOwnerId}, 'Other metrics owner', ${`metrics-other-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Metrics client', ${`metrics-client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES
        (${businessId}, ${ownerId}, 'Metrics business', ${`metrics-${uniqueSuffix}`}),
        (${otherBusinessId}, ${otherOwnerId}, 'Other metrics business', ${`metrics-other-${uniqueSuffix}`})
    `;
    await sql`
      INSERT INTO staff (id, business_id, user_id, display_name)
      VALUES
        (${staffId}, ${businessId}, ${ownerId}, 'Metrics professional'),
        (${otherStaffId}, ${otherBusinessId}, ${otherOwnerId}, 'Other professional')
    `;
    await sql`
      INSERT INTO services (id, business_id, name, duration_minutes, price_crc)
      VALUES
        (${serviceId}, ${businessId}, 'Metrics service', 30, 7000),
        (${otherServiceId}, ${otherBusinessId}, 'Other service', 30, 9000)
    `;
    await sql`
      INSERT INTO staff_services (staff_id, service_id, business_id)
      VALUES
        (${staffId}, ${serviceId}, ${businessId}),
        (${otherStaffId}, ${otherServiceId}, ${otherBusinessId})
    `;
    await sql`
      INSERT INTO appointments (id, business_id, staff_id, service_id, client_id, starts_at, ends_at, status)
      VALUES
        (${appointmentId}, ${businessId}, ${staffId}, ${serviceId}, ${clientId}, now() - interval '2 hours', now() - interval '90 minutes', 'completed'),
        (${otherAppointmentId}, ${otherBusinessId}, ${otherStaffId}, ${otherServiceId}, ${clientId}, now() - interval '2 hours', now() - interval '90 minutes', 'completed')
    `;

    const metrics = await getBusinessDashboardMetrics(
      ownerId,
      new Date(),
      testDb,
    );

    expect(metrics).toEqual([
      {
        businessId,
        pendingAppointments: 0,
        upcomingAppointments: 0,
        completedAppointments: 1,
        completedServiceValueCrc: "7000",
      },
    ]);
  });
});
