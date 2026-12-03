import { defineConfig, devices } from "@playwright/test";

// Port 3000 is often taken by another project on a developer machine.
const port = Number(process.env.E2E_PORT ?? 3210);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // The flows are tested against a production build: caching, redirects and
  // cookies behave differently under `next dev`.
  webServer: {
    command: `npm run build && npm run start -- --port ${port}`,
    url: baseURL,
    // Never reuse a server that is already listening: it may be an older build.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
