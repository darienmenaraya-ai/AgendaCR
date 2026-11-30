import { randomUUID } from "node:crypto";

import { neon } from "@neondatabase/serverless";
import { afterAll, describe, expect, it } from "vitest";

function getTestDatabaseUrl(): string {
  const testUrl = process.env.DATABASE_TEST_URL;
  if (!testUrl) {
    throw new Error(
      "Configura DATABASE_TEST_URL en .env.local con una rama aislada de Neon antes de ejecutar npm run test:db.",
    );
  }

  const appUrl = process.env.DATABASE_URL;
  if (appUrl) {
    const testHost = new URL(testUrl).hostname.replace("-pooler", "");
    const appHost = new URL(appUrl).hostname.replace("-pooler", "");
    if (testHost === appHost) {
      throw new Error(
        "DATABASE_TEST_URL apunta a la misma rama que DATABASE_URL. Usa una rama de prueba aislada.",
      );
    }
  }

  return testUrl;
}

const sql = neon(getTestDatabaseUrl());
const ownerId = randomUUID();
const clientId = randomUUID();
const businessId = randomUUID();
const otherBusinessId = randomUUID();
const serviceId = randomUUID();
const uniqueSuffix = randomUUID();
const preferredDate = "2027-01-15";

describe("lista de espera", () => {
  afterAll(async () => {
    await sql`DELETE FROM waitlist_entries WHERE client_id = ${clientId}`;
    await sql`DELETE FROM businesses WHERE id IN (${businessId}, ${otherBusinessId})`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${clientId})`;
  });

  it("evita duplicados y solo permite unir un servicio a su negocio", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Waitlist test owner', ${`waitlist-owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Waitlist test client', ${`waitlist-client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES
        (${businessId}, ${ownerId}, 'Waitlist test', ${`waitlist-${uniqueSuffix}`}),
        (${otherBusinessId}, ${ownerId}, 'Other waitlist test', ${`waitlist-other-${uniqueSuffix}`})
    `;
    await sql`
      INSERT INTO services (id, business_id, name, duration_minutes, price_crc)
      VALUES (${serviceId}, ${businessId}, 'Waitlist service', 30, 5000)
    `;

    await sql`
      INSERT INTO waitlist_entries (client_id, business_id, service_id, preferred_date)
      VALUES (${clientId}, ${businessId}, ${serviceId}, ${preferredDate})
    `;
    await expect(sql`
      INSERT INTO waitlist_entries (client_id, business_id, service_id, preferred_date)
      VALUES (${clientId}, ${businessId}, ${serviceId}, ${preferredDate})
    `).rejects.toMatchObject({ code: "23505" });

    const cancelled = await sql`
      UPDATE waitlist_entries
      SET status = 'cancelled'
      WHERE client_id = ${clientId} AND business_id = ${businessId}
      RETURNING status
    `;
    expect(cancelled).toEqual([{ status: "cancelled" }]);

    await expect(sql`
      INSERT INTO waitlist_entries (client_id, business_id, service_id, preferred_date)
      VALUES (${clientId}, ${otherBusinessId}, ${serviceId}, ${preferredDate})
    `).rejects.toMatchObject({ code: "23503" });
  });
});
