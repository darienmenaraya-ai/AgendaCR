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
const uniqueSuffix = randomUUID();

describe("notas privadas por negocio y cliente", () => {
  afterAll(async () => {
    await sql`DELETE FROM business_client_notes WHERE client_id = ${clientId}`;
    await sql`DELETE FROM businesses WHERE id IN (${businessId}, ${otherBusinessId})`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${clientId})`;
  });

  it("mantiene notas separadas por negocio y valida su longitud en PostgreSQL", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Client note test owner', ${`client-note-owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Client note test customer', ${`client-note-client-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES
        (${businessId}, ${ownerId}, 'Client note test', ${`client-note-${uniqueSuffix}`}),
        (${otherBusinessId}, ${ownerId}, 'Other client note test', ${`client-note-other-${uniqueSuffix}`})
    `;

    await sql`
      INSERT INTO business_client_notes (business_id, client_id, note, updated_by)
      VALUES (${businessId}, ${clientId}, 'Prefiere citas por la mañana.', ${ownerId})
    `;
    await sql`
      INSERT INTO business_client_notes (business_id, client_id, note, updated_by)
      VALUES (${otherBusinessId}, ${clientId}, 'Contactar por correo.', ${ownerId})
    `;
    await expect(sql`
      INSERT INTO business_client_notes (business_id, client_id, note, updated_by)
      VALUES (${businessId}, ${clientId}, '   ', ${ownerId})
    `).rejects.toMatchObject({ code: "23514" });

    const notes = await sql`
      SELECT business_id, note
      FROM business_client_notes
      WHERE client_id = ${clientId}
      ORDER BY business_id
    `;
    expect(notes).toHaveLength(2);
    expect(notes.map(({ note }) => note)).toContain(
      "Prefiere citas por la mañana.",
    );
    expect(notes.map(({ note }) => note)).toContain("Contactar por correo.");
  });
});
