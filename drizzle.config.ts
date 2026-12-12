import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

// Drizzle migrations must use the direct owner connection. Never fall back to
// DATABASE_URL, which is reserved for the limited-privilege application role.
const migrationUrl = process.env.DATABASE_URL_UNPOOLED;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(migrationUrl ? { dbCredentials: { url: migrationUrl } } : {}),
});
