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
const secondClientId = randomUUID();
const businessId = randomUUID();
const uniqueSuffix = randomUUID();

describe("favoritos de negocios", () => {
  afterAll(async () => {
    await sql`DELETE FROM business_favorites WHERE business_id = ${businessId}`;
    await sql`DELETE FROM businesses WHERE id = ${businessId}`;
    await sql`DELETE FROM users WHERE id IN (${ownerId}, ${clientId}, ${secondClientId})`;
  });

  it("evita duplicar un favorito y conserva favoritos de usuarios distintos", async () => {
    await sql`
      INSERT INTO users (id, name, email)
      VALUES
        (${ownerId}, 'Favorites test owner', ${`owner-${uniqueSuffix}@example.test`}),
        (${clientId}, 'Favorites test client', ${`client-${uniqueSuffix}@example.test`}),
        (${secondClientId}, 'Second favorites test client', ${`second-${uniqueSuffix}@example.test`})
    `;
    await sql`
      INSERT INTO businesses (id, owner_id, name, slug)
      VALUES (${businessId}, ${ownerId}, 'Favorites test', ${`favorites-${uniqueSuffix}`})
    `;

    await sql`
      INSERT INTO business_favorites (user_id, business_id)
      VALUES (${clientId}, ${businessId})
      ON CONFLICT DO NOTHING
    `;
    await sql`
      INSERT INTO business_favorites (user_id, business_id)
      VALUES (${clientId}, ${businessId})
      ON CONFLICT DO NOTHING
    `;
    await sql`
      INSERT INTO business_favorites (user_id, business_id)
      VALUES (${secondClientId}, ${businessId})
      ON CONFLICT DO NOTHING
    `;

    const favorites = await sql`
      SELECT user_id FROM business_favorites WHERE business_id = ${businessId}
    `;
    expect(favorites).toHaveLength(2);
    expect(favorites.map(({ user_id }) => user_id)).toContain(clientId);
    expect(favorites.map(({ user_id }) => user_id)).toContain(secondClientId);
  });
});
