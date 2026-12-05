import { randomUUID } from "node:crypto";

import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";
import { sameNeonEndpoint } from "../../scripts/neon-endpoint.mjs";
import { hasPostgresConstraint } from "../../src/lib/postgres-errors";

function getTestDatabaseUrl(): string {
  const testUrl = process.env.DATABASE_TEST_URL;
  if (!testUrl) {
    throw new Error(
      "Configura DATABASE_TEST_URL en .env.local con una rama aislada de Neon antes de ejecutar npm run test:db.",
    );
  }

  const appUrl = process.env.DATABASE_URL;
  if (appUrl && sameNeonEndpoint(testUrl, appUrl)) {
    throw new Error(
      "DATABASE_TEST_URL apunta a la misma rama que DATABASE_URL. Usa una rama de prueba aislada.",
    );
  }

  return testUrl;
}

const sql = neon(getTestDatabaseUrl());
const ownerId = randomUUID();
const clientId = randomUUID();
const businessId = randomUUID();
const staffId = randomUUID();
const serviceId = randomUUID();
const appointmentIds = Array.from({ length: 21 }, () => randomUUID());
const uniqueSuffix = randomUUID();

describe("límite concurrente de citas activas por cliente", () => {
  afterAll(async () => {
    await sql`DELETE FROM appointments WHERE business_id = ${businessId}`;
    await sql`DELETE FROM staff_services WHERE staff_id = ${staffId}`;
    await sql`DELETE FROM services WHERE id = ${serviceId}`;
    await sql`DELETE FROM staff WHERE id = ${staffId}`;
    await sql`DELETE FROM businesses WHERE id = ${businessId}`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${clientId})`;
  });

  it("limita a 20 incluso cuando dos reservas llegan al mismo tiempo", async () => {
    const trigger = await sql`
      SELECT 1
      FROM pg_trigger
      WHERE tgname = 'appointments_enforce_client_active_limit'
        AND tgrelid = 'appointments'::regclass
        AND NOT tgisinternal
    `;
    expect(trigger).toHaveLength(1);

    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Limit test owner', ${`owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Limit test client', ${`client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES (${businessId}, ${ownerId}, 'Limit test', ${`limit-${uniqueSuffix}`})
    `;
    await sql`
      INSERT INTO services (id, business_id, name, duration_minutes, price_crc)
      VALUES (${serviceId}, ${businessId}, 'Test service', 30, 1000)
    `;
    await sql`
      INSERT INTO staff (id, business_id, user_id, display_name)
      VALUES (${staffId}, ${businessId}, ${ownerId}, 'Test professional')
    `;
    await sql`
      INSERT INTO staff_services (staff_id, service_id, business_id)
      VALUES (${staffId}, ${serviceId}, ${businessId})
    `;

    const now = Date.now();
    for (let index = 0; index < 19; index += 1) {
      const startsAt = new Date(
        now + (index + 1) * 86_400_000 + 12 * 3_600_000,
      );
      const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
      await sql`
        INSERT INTO appointments
          (id, business_id, staff_id, service_id, client_id, starts_at, ends_at, status)
        VALUES
          (${appointmentIds[index]}, ${businessId}, ${staffId}, ${serviceId}, ${clientId}, ${startsAt.toISOString()}, ${endsAt.toISOString()}, 'pending')
      `;
    }

    const concurrentInserts = [19, 20].map((index) => {
      const startsAt = new Date(
        now + (index + 1) * 86_400_000 + 12 * 3_600_000,
      );
      const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
      return sql`
        INSERT INTO appointments
          (id, business_id, staff_id, service_id, client_id, starts_at, ends_at, status)
        VALUES
          (${appointmentIds[index]}, ${businessId}, ${staffId}, ${serviceId}, ${clientId}, ${startsAt.toISOString()}, ${endsAt.toISOString()}, 'confirmed')
      `;
    });
    const results = await Promise.allSettled(concurrentInserts);
    const accepted = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(accepted).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    const rejectedResult = rejected[0];
    expect(
      rejectedResult?.status === "rejected" &&
        hasPostgresConstraint(
          rejectedResult.reason,
          "appointments_client_active_limit",
        ),
    ).toBe(true);

    const activeAppointments = await sql`
      SELECT count(*)::int AS total
      FROM appointments
      WHERE client_id = ${clientId}
        AND status IN ('pending', 'confirmed')
        AND starts_at > now()
    `;
    expect(activeAppointments[0]?.total).toBe(20);
  });
});
