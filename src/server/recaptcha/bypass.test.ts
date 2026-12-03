// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const error = vi.spyOn(console, "error");

beforeEach(() => {
  // The module remembers that it has complained.
  vi.resetModules();
  error.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function bypasses(env: {
  flag?: string;
  vercel?: string;
  api?: string;
}): Promise<boolean> {
  vi.stubEnv("E2E_RECAPTCHA_BYPASS", env.flag);
  vi.stubEnv("VERCEL", env.vercel);
  vi.stubEnv("API_BASE_URL", env.api);
  const { bypassesRecaptcha } = await import("./bypass");
  return bypassesRecaptcha();
}

const local = "http://localhost:8080";
const remote = "https://api.example.test";

describe("the bypass for browser tests", () => {
  it.each([local, "http://127.0.0.1:3211", "http://[::1]:3211"])(
    "is on with the flag, off Vercel, with the API at %s",
    async (api) => {
      expect(await bypasses({ flag: "1", api })).toBe(true);
      expect(error).not.toHaveBeenCalled();
    },
  );

  it.each([
    { vercel: "1", api: local },
    { vercel: "", api: local },
    { api: remote },
    { api: "https://localhost.example.test" },
    { api: undefined },
    { api: "not an address" },
    { vercel: "1", api: remote },
    { vercel: "1", api: undefined },
  ])("is off with the flag and %j, which is logged", async (env) => {
    expect(await bypasses({ flag: "1", ...env })).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, "", "0", "true"])(
    "is off when the flag is %j, whatever the rest is",
    async (flag) => {
      for (const vercel of [undefined, "1"]) {
        for (const api of [local, remote, undefined]) {
          expect(await bypasses({ flag, vercel, api })).toBe(false);
        }
      }
      expect(error).not.toHaveBeenCalled();
    },
  );

  it("is logged once, and not with every sign-up", async () => {
    vi.stubEnv("E2E_RECAPTCHA_BYPASS", "1");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("API_BASE_URL", local);
    const { bypassesRecaptcha } = await import("./bypass");
    expect(bypassesRecaptcha()).toBe(false);
    expect(bypassesRecaptcha()).toBe(false);
    expect(error).toHaveBeenCalledTimes(1);
  });
});
