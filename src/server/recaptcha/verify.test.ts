// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { verifyRecaptcha } from "./verify";

const fetchMock =
  vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const error = vi.spyOn(console, "error");

const secret = "made-up-secret";
const good = { success: true, score: 0.9, action: "signup" };

beforeEach(() => {
  fetchMock.mockReset();
  error.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("RECAPTCHA_SECRET_KEY", secret);
  vi.stubEnv("E2E_RECAPTCHA_BYPASS", undefined);
  vi.stubEnv("VERCEL", undefined);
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
    expect(JSON.stringify(error.mock.calls)).not.toMatch(/made-up|token/);
  });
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
