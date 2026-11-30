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
const staffId = randomUUID();
const serviceId = randomUUID();
const appointmentId = randomUUID();
const secondAppointmentId = randomUUID();
const uniqueSuffix = randomUUID();

describe("reseñas verificadas", () => {
  afterAll(async () => {
    await sql`DELETE FROM appointments WHERE id IN (${appointmentId}, ${secondAppointmentId})`;
    await sql`DELETE FROM businesses WHERE id = ${businessId}`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${clientId})`;
  });

  it("permite una reseña por cita y rechaza calificaciones fuera del rango", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Review test owner', ${`review-owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Review test client', ${`review-client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES (${businessId}, ${ownerId}, 'Review test', ${`review-${uniqueSuffix}`})
    `;
    await sql`
      INSERT INTO staff (id, business_id, user_id, display_name)
      VALUES (${staffId}, ${businessId}, ${ownerId}, 'Review professional')
    `;
    await sql`
      INSERT INTO services (id, business_id, name, duration_minutes, price_crc)
      VALUES (${serviceId}, ${businessId}, 'Review service', 30, 5000)
    `;
    await sql`
      INSERT INTO staff_services (staff_id, service_id, business_id)
      VALUES (${staffId}, ${serviceId}, ${businessId})
    `;
    await sql`
      INSERT INTO appointments (id, business_id, staff_id, service_id, client_id, starts_at, ends_at, status)
      VALUES
        (${appointmentId}, ${businessId}, ${staffId}, ${serviceId}, ${clientId}, now() - interval '2 hours', now() - interval '90 minutes', 'completed'),
        (${secondAppointmentId}, ${businessId}, ${staffId}, ${serviceId}, ${clientId}, now() - interval '1 hour', now() - interval '30 minutes', 'completed')
    `;

    await sql`
      INSERT INTO business_reviews (appointment_id, rating, comment)
      VALUES (${appointmentId}, 5, 'Excelente servicio')
    `;
    await expect(sql`
      INSERT INTO business_reviews (appointment_id, rating)
      VALUES (${appointmentId}, 4)
    `).rejects.toMatchObject({ code: "23505" });
    await expect(sql`
      INSERT INTO business_reviews (appointment_id, rating)
      VALUES (${secondAppointmentId}, 6)
    `).rejects.toMatchObject({ code: "23514" });

    const reviews = await sql`
      SELECT appointment_id, rating, comment
      FROM business_reviews
      WHERE appointment_id = ${appointmentId}
    `;
    expect(reviews).toEqual([
      {
        appointment_id: appointmentId,
        rating: 5,
        comment: "Excelente servicio",
      },
    ]);
  });
});
