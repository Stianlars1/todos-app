import { defineConfig, devices } from "@playwright/test";

import { baseURL, port, stubPort, stubURL } from "./e2e/support/addresses";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `node e2e/support/stub-api.mts ${stubPort}`,
      // Answers 403, like the real API does, which counts as being up.
      url: stubURL,
      reuseExistingServer: false,
    },
    // The flows are tested against a production build: caching, redirects and
    // cookies behave differently under `next dev`.
    {
      command: `npm run build && npm run start -- --port ${port}`,
      url: baseURL,
      // Never reuse a server that is already listening: it may be an older build.
      reuseExistingServer: false,
      timeout: 180_000,
      // These win over a developer's .env.local. The bypass also needs the API
      // to be on this machine: src/server/recaptcha/bypass.ts.
      env: { API_BASE_URL: stubURL, E2E_RECAPTCHA_BYPASS: "1" },
    },
  ],
});
