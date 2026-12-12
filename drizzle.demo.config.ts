import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";
import { sameNeonEndpoint } from "./scripts/neon-endpoint.mjs";

config({ path: ".env.local" });

const demoDatabaseUrl = process.env.DATABASE_DEMO_URL;
const protectedUrls = [
  process.env.DATABASE_URL,
  process.env.DATABASE_TEST_URL,
].filter((value): value is string => Boolean(value));

if (!demoDatabaseUrl) {
  throw new Error(
    "Define DATABASE_DEMO_URL en .env.local para migrar solo la base dedicada a la demostración.",
  );
}

if (protectedUrls.some((url) => sameNeonEndpoint(url, demoDatabaseUrl))) {
  throw new Error(
    "DATABASE_DEMO_URL comparte el endpoint de producción o pruebas. No se aplicaron migraciones.",
  );
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: demoDatabaseUrl },
  migrations: {
    schema: "drizzle_demo",
    table: "__drizzle_migrations",
  },
});
