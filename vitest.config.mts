import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^server-only$/,
        // Next.js enforces this boundary during builds; unit tests use its no-op marker.
        replacement: fileURLToPath(
          new URL(
            "./node_modules/next/dist/compiled/server-only/empty.js",
            import.meta.url,
          ),
        ),
      },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
