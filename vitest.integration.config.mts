import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Needs a running API, so it is not part of `npm test` (vitest.config.mts).
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      // See vitest.config.mts.
      "server-only": fileURLToPath(
        new URL("./node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["integration/**/*.test.ts"],
    env: { API_BASE_URL: process.env.API_BASE_URL ?? "http://localhost:8080" },
  },
});
