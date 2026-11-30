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
const ownerId = randomUUID();
const businessId = randomUUID();
const uniqueSuffix = randomUUID();

describe("políticas de reserva del negocio", () => {
  afterAll(async () => {
    await sql`DELETE FROM businesses WHERE id = ${businessId}`;
    await sql`DELETE FROM users WHERE id = ${ownerId}`;
  });

  it("usa valores predeterminados y limita configuraciones inválidas en PostgreSQL", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES (${ownerId}, 'Booking policy test owner', ${`booking-policy-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES (${businessId}, ${ownerId}, 'Booking policy test', ${`booking-policy-${uniqueSuffix}`})
    `;

    const [defaults] = await sql`
      SELECT minimum_booking_notice_minutes, cancellation_window_hours
      FROM businesses
      WHERE id = ${businessId}
    `;
    expect(defaults).toEqual({
      minimum_booking_notice_minutes: 60,
      cancellation_window_hours: 2,
    });

    const [updated] = await sql`
      UPDATE businesses
      SET minimum_booking_notice_minutes = 0,
          cancellation_window_hours = 24
      WHERE id = ${businessId}
      RETURNING minimum_booking_notice_minutes, cancellation_window_hours
    `;
    expect(updated).toEqual({
      minimum_booking_notice_minutes: 0,
      cancellation_window_hours: 24,
    });

    await expect(sql`
      UPDATE businesses
      SET minimum_booking_notice_minutes = 10081
      WHERE id = ${businessId}
    `).rejects.toMatchObject({ code: "23514" });
    await expect(sql`
      UPDATE businesses
      SET cancellation_window_hours = -1
      WHERE id = ${businessId}
    `).rejects.toMatchObject({ code: "23514" });
  });
});
