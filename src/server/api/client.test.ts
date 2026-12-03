// @vitest-environment node
import { inspect } from "node:util";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { refreshTokens, signIn, signUp } from "./auth";
import { apiBaseUrl, apiRequest } from "./client";
import { ApiError } from "./errors";
import { getBasicUser } from "./user";

const fetchMock = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubEnv("API_BASE_URL", "https://api.example.test");
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

function answer(status: number, body: string | null, type?: string) {
  fetchMock.mockResolvedValueOnce(
    new Response(body, {
      status,
      headers: type ? { "content-type": type } : undefined,
    }),
  );
}

const anything = () => apiRequest({ path: "/api/x", schema: z.unknown() });

describe("the address", () => {
  it.each([
    ["https://api.example.test", "https://api.example.test/"],
    ["https://example.test/base", "https://example.test/base/"],
    ["http://localhost:8080", "http://localhost:8080/"],
    ["http://127.0.0.1:8080/", "http://127.0.0.1:8080/"],
    ["http://[::1]:8080", "http://[::1]:8080/"],
    ["https://example.test/base/", "https://example.test/base/"],
    // Pasted into a settings page with a space or a newline around it.
    ["https://api.example.test ", "https://api.example.test/"],
    [" https://api.example.test", "https://api.example.test/"],
    ["\thttps://example.test/base\n", "https://example.test/base/"],
  ])("accepts %j", (value, href) => {
    vi.stubEnv("API_BASE_URL", value);
    expect(apiBaseUrl().href).toBe(href);
  });

  it.each([
    "",
    "api.example.test",
    "http://api.example.test",
    "http://localhost.example.test",
    "http://127.0.0.1.example.test",
    "http://192.168.0.2:8080",
    "ftp://localhost",
    "https://name:word@api.example.test",
    "https://name@api.example.test",
    "https://:word@api.example.test",
    " ",
    "https://",
    "https://api.exa mple.test",
    "https://api.example.test/a b",
    // The URL parser drops a newline, which leaves another host.
    "https://api.example.test\n.evil.example",
    "https://api.example.test?x=1",
    "https://api.example.test/base?x=1",
    "https://api.example.test/?",
    "https://api.example.test#top",
    "https://api.example.test/base#top",
  ])("is not configured with %j", (value) => {
    vi.stubEnv("API_BASE_URL", value);
    expect(() => apiBaseUrl()).toThrow(
      expect.objectContaining({ name: "ApiError", kind: "not_configured" }),
    );
  });

  it("cannot be changed by the path", async () => {
    vi.stubEnv("API_BASE_URL", "https://example.test/base");
    fetchMock.mockImplementation(async () => Response.json({}));
    await apiRequest({ path: "/api/x?y=1", schema: z.unknown() });
    await apiRequest({ path: "/https://evil.example/", schema: z.unknown() });
    await apiRequest({ path: "//evil.example/", schema: z.unknown() });
    expect(fetchMock.mock.calls.map(([url]) => url.href)).toEqual([
      "https://example.test/base/api/x?y=1",
      "https://example.test/base/https://evil.example/",
      "https://example.test/base//evil.example/",
    ]);
  });
});

describe("the request", () => {
  it("sends JSON and the token, follows no redirect and is not cached", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));
    const result = await apiRequest({
      path: "/api/x",
      method: "POST",
      body: { a: 1 },
      token: "access",
      schema: z.object({ ok: z.boolean() }),
    });
    expect(result).toEqual({ ok: true });
    const [, init] = fetchMock.mock.calls[0]!;
    expect(init).toMatchObject({
      method: "POST",
      body: '{"a":1}',
      redirect: "error",
      cache: "no-store",
    });
    expect(Object.fromEntries(new Headers(init.headers))).toEqual({
      accept: "application/json",
      authorization: "Bearer access",
      "content-type": "application/json",
    });
  });

  it("keeps only the tokens of a refresh", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ accessToken: "a", refreshToken: "r", user: { id: 1 } }),
    );
    expect(await refreshTokens("old")).toEqual({
      accessToken: "a",
      refreshToken: "r",
    });
  });
});

describe("what went wrong", () => {
  it.each([
    [400, "validation"],
    [401, "unauthorized"],
    [403, "refused"],
    [404, "not_found"],
    [409, "conflict"],
    [422, "validation"],
    [429, "refused"],
    [500, "server"],
    [503, "server"],
  ])("HTTP %i is %s", async (status, kind) => {
    answer(status, null);
    expect(await failure(anything())).toMatchObject({ kind, status });
  });

  it("no answer is network", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await failure(anything())).toMatchObject({
      kind: "network",
      status: undefined,
    });
  });

  it("an answer that breaks off is network", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new TypeError("terminated"));
          },
        }),
      ),
    );
    expect(await failure(anything())).toMatchObject({ kind: "network" });
  });

  it("another shape is invalid_response", async () => {
    answer(200, "{}", "application/json");
    expect(
      await failure(apiRequest({ path: "/api/x", schema: z.string() })),
    ).toMatchObject({ kind: "invalid_response", status: 200 });
  });

  it("a rejected access token is unauthorized, also as a 403", async () => {
    for (const status of [401, 403]) {
      answer(status, null);
      expect(await failure(getBasicUser("bad"))).toMatchObject({
        kind: "unauthorized",
        status,
      });
    }
    answer(429, null);
    expect(await failure(getBasicUser("good"))).toMatchObject({
      kind: "refused",
    });
  });
});

describe("the API's own words", () => {
  const json = "application/json";

  it.each([
    ["message", 409, '{"message":" The e-mail is taken "}', json],
    ["error", 409, '{"error":"The e-mail is taken"}', json],
    ["plain text", 409, "The e-mail is taken", "text/plain"],
    [
      "message beside the HTTP phrase",
      409,
      '{"status":409,"error":"Conflict","message":"The e-mail is taken"}',
      json,
    ],
  ])("are read from %s", async (_, status, body, type) => {
    answer(status, body, type);
    expect((await failure(anything())).serverMessage).toBe(
      "The e-mail is taken",
    );
  });

  it.each([
    ["a 500 with a message", 500, '{"message":"could not execute"}', json],
    ["a 503 in plain text", 503, "upstream down", "text/plain"],
    [
      "Spring's default body",
      403,
      '{"timestamp":"2026-12-03T09:00:00Z","status":403,"error":"Forbidden","path":"/api/x"}',
      json,
    ],
    [
      "Spring's default body with a phrase this runtime does not know",
      422,
      '{"timestamp":1,"status":422,"error":"Unprocessable Content","path":"/api/x"}',
      json,
    ],
    ["an HTTP phrase alone", 403, '{"error":"forbidden"}', json],
    ["an HTTP phrase as the message", 400, '{"message":"Bad Request"}', json],
    ["an HTTP phrase as text", 404, "Not Found", "text/plain"],
    ["an HTML page", 403, "<html>no</html>", "text/html"],
    ["an empty body", 403, null, undefined],
    ["broken JSON", 400, "{", json],
    ["JSON without a text", 400, '{"message":{"a":1}}', json],
    ["a JSON null", 400, "null", json],
  ])("are not taken from %s", async (_, status, body, type) => {
    answer(status, body, type);
    expect((await failure(anything())).serverMessage).toBeUndefined();
  });

  it("are cut when long", async () => {
    answer(400, "x".repeat(5000), "text/plain");
    expect((await failure(anything())).serverMessage).toHaveLength(300);
  });
});

describe("no secret in an error", () => {
  // The error as a log would print it: message, stack, causes and properties.
  const printed = (error: unknown) =>
    inspect(error, { depth: Infinity, showHidden: true });

  const account = {
    email: "kari@example.test",
    password: "pass-in-request",
    firstName: "Kari",
    lastName: "Nordmann",
  };

  it.each([
    ["is refused", () => answer(403, null)],
    ["fails", () => answer(500, '{"message":"pass-in-request"}')],
    [
      "gets no answer",
      () => fetchMock.mockRejectedValueOnce(new TypeError("fetch failed")),
    ],
    [
      "gets broken JSON",
      () => answer(200, "token-in-answer {", "application/json"),
    ],
    [
      "gets another shape",
      () =>
        answer(
          200,
          '{"accessToken":"token-in-answer","refreshToken":["token-in-answer"]}',
          "application/json",
        ),
    ],
  ])("when a call %s", async (_, arrange) => {
    for (const call of [
      () => signIn(account),
      () => signUp(account),
      () => refreshTokens("token-in-request"),
      () => getBasicUser("token-in-request"),
    ]) {
      arrange();
      const text = printed(await failure(call()));
      expect(text).not.toContain("pass-in-request");
      expect(text).not.toContain("token-in");
    }
  });

  const json = "application/json";

  it.each<[string, number, (secret: string) => string, string]>([
    ["a JSON message", 400, (s) => JSON.stringify({ message: s }), json],
    ["a JSON error", 409, (s) => JSON.stringify({ error: `Bad: ${s}` }), json],
    ["a text", 400, (s) => `Rejected value '${s}'`, "text/plain"],
    ["a text of JSON", 422, (s) => JSON.stringify({ got: s }), "text/plain"],
    ["only the secret", 401, (s) => s, "text/plain"],
    // Cut at 300 characters, the text would end in the middle of the secret.
    ["a long text", 400, (s) => `${"x".repeat(292)}${s}`, "text/plain"],
  ])("when a 4xx repeats it in %s", async (_, status, bodyWith, type) => {
    for (const [secret, call] of [
      [account.password, () => signIn(account)],
      [account.password, () => signUp(account)],
      [
        ' in "quotes" \\ ',
        () => signIn({ ...account, password: ' in "quotes" \\ ' }),
      ],
      ["refresh-in-request", () => refreshTokens("refresh-in-request")],
      ["bearer-in-request", () => getBasicUser("bearer-in-request")],
    ] as const) {
      answer(status, bodyWith(secret), type);
      const error = await failure(call());
      expect(error.status).toBe(status);
      expect(error.serverMessage).toBeUndefined();
      expect(printed(error)).not.toMatch(/-in-req|quotes/);
    }
  });

  it("when a 4xx repeats a nested password of the body", async () => {
    const body = { a: [{ newPassword: "deep-in-request" }], password: "abc" };
    const call = () =>
      apiRequest({ path: "/api/x", method: "POST", body, schema: z.unknown() });

    answer(400, "No: deep-in-request", "text/plain");
    expect((await failure(call())).serverMessage).toBeUndefined();

    // Values of at most three characters are in many ordinary words.
    answer(400, "The abc is wrong", "text/plain");
    expect((await failure(call())).serverMessage).toBe("The abc is wrong");
  });

  it("but a message that names what is no secret is kept", async () => {
    const taken = `User ${account.email} already exists`;
    answer(409, JSON.stringify({ message: taken }), json);
    const error = await failure(signUp({ ...account, lastName: "User" }));
    expect(error.serverMessage).toBe(taken);
  });

  it("nor any of the API's words, which are still there to be read", async () => {
    answer(409, '{"message":"That one is taken"}', json);
    const error = await failure(signUp(account));
    expect(error.serverMessage).toBe("That one is taken");
    expect(printed(error)).not.toContain("taken");
    expect(inspect(error)).not.toContain("taken");
    expect(JSON.stringify(error)).not.toContain("taken");
    expect(JSON.stringify({ ...error })).not.toContain("taken");
  });

  it("when the token cannot be sent in a header", async () => {
    for (const token of ["token-in-request\n", "token-in-request☃"]) {
      const error = await failure(getBasicUser(token));
      expect(error.kind).toBe("unauthorized");
      expect(printed(error)).not.toContain("token-in");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
