// @vitest-environment node
import { inspect } from "node:util";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyRecaptcha } from "./verify";

// Whoever scripts the request decides what its headers say.
const forged = vi.hoisted(() => ({
  headers: vi.fn(
    async () =>
      new Headers({ host: "evil.example", "x-forwarded-host": "evil.example" }),
  ),
}));
vi.mock("next/headers", () => forged);

const fetchMock =
  vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const error = vi.spyOn(console, "error");

const secret = "made-up-secret";
const good = {
  success: true,
  score: 0.9,
  action: "signup",
  hostname: "app.taskbuddy.dev",
};

beforeEach(() => {
  fetchMock.mockReset();
  error.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  forged.headers.mockClear();
  vi.stubEnv("RECAPTCHA_SECRET_KEY", secret);
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", "made-up-key");
  vi.stubEnv("E2E_RECAPTCHA_BYPASS", undefined);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("VERCEL_URL", undefined);
  vi.stubEnv("VERCEL_BRANCH_URL", undefined);
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
  vi.stubEnv("API_BASE_URL", "http://localhost:8080");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const answer = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }));

describe("the check", () => {
  it("sends the secret and the token in a form body", async () => {
    answer(good);
    expect(await verifyRecaptcha("made-up-token")).toBe("passed");

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://www.google.com/recaptcha/api/siteverify");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(URLSearchParams);
    expect(String(init.body)).toBe(
      "secret=made-up-secret&response=made-up-token",
    );
  });

  it("passes a score of 0.5", async () => {
    answer({ ...good, score: 0.5 });
    expect(await verifyRecaptcha("token")).toBe("passed");
  });

  it.each([
    { ...good, score: 0.49 },
    { ...good, score: "0.9" },
    { ...good, score: undefined },
    { ...good, action: "login" },
    { ...good, action: undefined },
    { ...good, success: false },
    { ...good, success: "true" },
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { success: false, "error-codes": ["invalid-input-response"] },
    {},
  ])("refuses %j", async (body) => {
    answer(body);
    expect(await verifyRecaptcha("token")).toBe("refused");
    expect(error).not.toHaveBeenCalled();
  });

  it.each([null, "", new File([], "token")])(
    "refuses without a token (%j), and does not ask Google",
    async (token) => {
      expect(await verifyRecaptcha(token)).toBe("refused");
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});

describe("the host name the token was made on", () => {
  const onVercel = () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_URL", "app-abc123.vercel.app");
    vi.stubEnv("VERCEL_BRANCH_URL", "app-git-v2.vercel.app");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "Production.example.test");
  };
  const checked = (hostname: unknown) => {
    answer({ ...good, hostname });
    return verifyRecaptcha("token");
  };

  it.each([
    "app.taskbuddy.dev",
    "App.TaskBuddy.DEV",
    "app-abc123.vercel.app",
    "app-git-v2.vercel.app",
    "production.example.test",
  ])("passes on Vercel when it is %s", async (hostname) => {
    onVercel();
    expect(await checked(hostname)).toBe("passed");
  });

  it.each(["app.taskbuddy.dev", "localhost", "127.0.0.1"])(
    "passes outside Vercel when it is %s",
    async (hostname) => {
      expect(await checked(hostname)).toBe("passed");
    },
  );

  it.each([
    "localhost",
    "127.0.0.1",
    "evil.example",
    "taskbuddy.dev",
    "app.taskbuddy.dev.evil.example",
    "evil.vercel.app",
    "",
    undefined,
    null,
    ["app.taskbuddy.dev"],
  ])("refuses %j on Vercel", async (hostname) => {
    onVercel();
    expect(await checked(hostname)).toBe("refused");
  });

  it.each([
    "evil.example",
    "app.taskbuddy.dev.evil.example",
    "localhost.evil.example",
    // Vercel's names, which are not set here.
    "app-abc123.vercel.app",
    "",
    undefined,
  ])("refuses %j outside Vercel", async (hostname) => {
    expect(await checked(hostname)).toBe("refused");
  });

  it("says in the log which host a token was refused for", async () => {
    await checked("new.taskbuddy.example");
    expect(error).toHaveBeenCalledExactlyOnceWith(
      'A reCAPTCHA token was refused, made on "new.taskbuddy.example"',
    );
    error.mockClear();
    await checked(`${"x".repeat(500)}`);
    expect(String(error.mock.calls[0]?.[0]).length).toBeLessThan(200);
  });

  it("does not match an empty name with an empty setting", async () => {
    vi.stubEnv("VERCEL_URL", "");
    expect(await checked("")).toBe("refused");
  });

  it("is not taken from the request's headers", async () => {
    // They say evil.example, see above.
    expect(await checked("evil.example")).toBe("refused");
    expect(await checked("app.taskbuddy.dev")).toBe("passed");
    expect(forged.headers).not.toHaveBeenCalled();
  });
});

describe("a check that cannot be made lets nobody in", () => {
  it.each([undefined, "", " "])("with the secret %j", async (value) => {
    vi.stubEnv("RECAPTCHA_SECRET_KEY", value);
    vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SECRET_KEY", "made-up-secret");
    expect(await verifyRecaptcha("token")).toBe("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("when Google does not know the secret", async () => {
    answer({ success: false, "error-codes": ["invalid-input-secret"] });
    expect(await verifyRecaptcha("token")).toBe("unavailable");
  });

  it("when Google fails, or answers with something else", async () => {
    answer(good, 500);
    expect(await verifyRecaptcha("token")).toBe("unavailable");
    answer(null);
    expect(await verifyRecaptcha("token")).toBe("unavailable");
    fetchMock.mockResolvedValueOnce(new Response("<html>"));
    expect(await verifyRecaptcha("token")).toBe("unavailable");
  });

  it("when Google cannot be reached, and logs no secret or token", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError(`failed: ${secret} token`));
    expect(await verifyRecaptcha("token")).toBe("unavailable");
    expect(error).toHaveBeenCalledTimes(1);
    expect(inspect(error.mock.calls, { depth: 10 })).not.toMatch(
      /made-up|token/,
    );
  });

  it("when Google does not answer in time", async () => {
    const clock = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValueOnce(clock.signal);
    // Hangs until its signal says stop, like the real one.
    fetchMock.mockImplementationOnce(
      (_, { signal }) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    const result = verifyRecaptcha("token");
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(timeout).toHaveBeenCalledWith(5_000);
    expect(fetchMock.mock.calls[0]![1].signal).toBe(clock.signal);
    clock.abort();
    expect(await result).toBe("unavailable");
    timeout.mockRestore();
  });

  it.each([undefined, "", " "])(
    "with the site key %j, which is logged once",
    async (value) => {
      vi.resetModules();
      const { verifyRecaptcha: verify } = await import("./verify");
      vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", value);
      // The page had no key to get a token with.
      expect(await verify(null)).toBe("unavailable");
      expect(await verify(null)).toBe("unavailable");
      expect(fetchMock).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
      const logged = inspect(error.mock.calls, { depth: 10 });
      expect(logged).toContain("NEXT_PUBLIC_RECAPTCHA_SITE_KEY");
      expect(logged).not.toContain("made-up");
    },
  );
});

describe("with the bypass for browser tests", () => {
  it("passes without a token and without asking Google", async () => {
    vi.stubEnv("E2E_RECAPTCHA_BYPASS", "1");
    vi.stubEnv("RECAPTCHA_SECRET_KEY", undefined);
    expect(await verifyRecaptcha(null)).toBe("passed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("checks as always when a condition for it fails", async () => {
    vi.stubEnv("E2E_RECAPTCHA_BYPASS", "1");
    vi.stubEnv("VERCEL", "1");
    expect(await verifyRecaptcha(null)).toBe("refused");
    answer({ ...good, score: 0.1 });
    expect(await verifyRecaptcha("token")).toBe("refused");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
