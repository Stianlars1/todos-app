import { defineConfig, devices } from "@playwright/test";

// One flow against a running taskbuddy-api instead of the stand-in. Not part of
// `npm run test:e2e` or CI: `npm run test:e2e:api`.

const apiURL = process.env.API_BASE_URL ?? "http://localhost:8080";
// The test makes an account, so never anywhere but on this machine.
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(apiURL).hostname)) {
  throw new Error("test:e2e:api only runs against an API on this machine.");
}

const port = Number(process.env.E2E_API_PORT ?? 3212);
const baseURL = `http://localhost:${port}`;

export default defineConfig<{ apiURL: string }>({
  testDir: "./e2e-api",
  reporter: "list",
  use: { baseURL, apiURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
    // No request to Google, see src/server/recaptcha/bypass.ts.
    env: { API_BASE_URL: apiURL, E2E_RECAPTCHA_BYPASS: "1" },
  },
});
