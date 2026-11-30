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
const clientId = randomUUID();
const businessId = randomUUID();
const otherBusinessId = randomUUID();
const serviceId = randomUUID();
const otherServiceId = randomUUID();
const staffId = randomUUID();
const otherStaffId = randomUUID();
const promotionId = randomUUID();
const appointmentId = randomUUID();
const uniqueSuffix = randomUUID();

describe("promociones y precio histórico de citas", () => {
  afterAll(async () => {
    await sql`DELETE FROM appointments WHERE id = ${appointmentId}`;
    await sql`DELETE FROM businesses WHERE id IN (${businessId}, ${otherBusinessId})`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${clientId})`;
  });

  it("aplica restricciones de promoción y conserva el precio de la cita", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Promotion test owner', ${`promotion-owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Promotion test client', ${`promotion-client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES
        (${businessId}, ${ownerId}, 'Promotion test', ${`promotion-${uniqueSuffix}`}),
        (${otherBusinessId}, ${ownerId}, 'Other promotion test', ${`promotion-other-${uniqueSuffix}`})
    `;
    await sql`
      INSERT INTO services (id, business_id, name, duration_minutes, price_crc)
      VALUES
        (${serviceId}, ${businessId}, 'Promotion service', 30, 5555),
        (${otherServiceId}, ${otherBusinessId}, 'Other promotion service', 30, 8000)
    `;
    await sql`
      INSERT INTO staff (id, business_id, user_id, display_name)
      VALUES
        (${staffId}, ${businessId}, ${ownerId}, 'Promotion professional'),
        (${otherStaffId}, ${otherBusinessId}, ${ownerId}, 'Other professional')
    `;
    await sql`
      INSERT INTO staff_services (business_id, staff_id, service_id)
      VALUES
        (${businessId}, ${staffId}, ${serviceId}),
        (${otherBusinessId}, ${otherStaffId}, ${otherServiceId})
    `;

    await sql`
      INSERT INTO promotions (id, business_id, code, discount_type, discount_value)
      VALUES (${promotionId}, ${businessId}, 'WELCOME15', 'percentage', 15)
    `;
    await expect(sql`
      INSERT INTO promotions (business_id, code, discount_type, discount_value)
      VALUES (${businessId}, 'INVALID101', 'percentage', 101)
    `).rejects.toMatchObject({ code: "23514" });
    await expect(sql`
      INSERT INTO promotions (business_id, code, discount_type, discount_value)
      VALUES (${businessId}, 'lowercase', 'fixed', 500)
    `).rejects.toMatchObject({ code: "23514" });

    const startsAt = new Date(Date.now() + 60 * 60 * 1_000);
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1_000);
    await sql`
      INSERT INTO appointments (
        id, business_id, staff_id, service_id, client_id, starts_at, ends_at,
        price_crc, discount_crc, total_price_crc, promotion_id
      ) VALUES (
        ${appointmentId}, ${businessId}, ${staffId}, ${serviceId}, ${clientId},
        ${startsAt}, ${endsAt}, 5555, 833, 4722, ${promotionId}
      )
    `;
    const [appointment] = await sql`
      SELECT price_crc, discount_crc, total_price_crc, promotion_id
      FROM appointments
      WHERE id = ${appointmentId}
    `;
    expect(appointment).toEqual({
      price_crc: 5555,
      discount_crc: 833,
      total_price_crc: 4722,
      promotion_id: promotionId,
    });

    await expect(sql`
      UPDATE appointments SET total_price_crc = 4700 WHERE id = ${appointmentId}
    `).rejects.toMatchObject({ code: "23514" });
    await expect(sql`
      INSERT INTO appointments (
        business_id, staff_id, service_id, client_id, starts_at, ends_at,
        price_crc, discount_crc, total_price_crc, promotion_id
      ) VALUES (
        ${otherBusinessId}, ${otherStaffId}, ${otherServiceId}, ${clientId},
        ${new Date(endsAt.getTime() + 60 * 60 * 1_000)},
        ${new Date(endsAt.getTime() + 90 * 60 * 1_000)},
        8000, 1200, 6800, ${promotionId}
      )
    `).rejects.toMatchObject({ code: "23503" });
  });
});
