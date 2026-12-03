// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getCurrentUser } from "./current-user";

const request = vi.hoisted(() => ({ cookies: {} as Record<string, string> }));
vi.mock("next/headers", () => ({
  // Only what a Server Component can do: there is no `set` and no `delete`.
  cookies: async () => ({
    get: (name: string) =>
      name in request.cookies ? { value: request.cookies[name] } : undefined,
  }),
}));
vi.mock("next-intl/server", () => ({ getLocale: async () => "nb" }));

const user = {
  id: 1,
  email: "kari@example.test",
  firstName: "Kari",
  lastName: "Nordmann",
  profilePictureUrl: null,
  locale: null,
};

const fetchMock = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();

beforeEach(() => {
  request.cookies = {};
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_BASE_URL", "http://localhost:8080");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const toSignIn = (locale: string) => ({
  digest: expect.stringMatching(`^NEXT_REDIRECT;\\w+;/${locale}/sign-in;`),
});

describe("the current user", () => {
  it("is who the API says the access token belongs to", async () => {
    request.cookies = { tb_access: "good", tb_refresh: "r" };
    fetchMock.mockResolvedValueOnce(Response.json(user));
    expect(await getCurrentUser()).toEqual(user);
    const [url, init] = fetchMock.mock.lastCall!;
    expect(url.pathname).toBe("/api/user/basic");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer good");
    expect(init.cache).toBe("no-store");
  });

  it("goes to sign-in without a session, and asks nobody", async () => {
    await expect(getCurrentUser()).rejects.toMatchObject(toSignIn("nb"));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("goes to sign-in in the language an action names", async () => {
    await expect(getCurrentUser("en")).rejects.toMatchObject(toSignIn("en"));
  });

  it.each([401, 403])(
    "goes to sign-in when the API answers the token with %i",
    async (status) => {
      request.cookies = { tb_access: "bad", tb_refresh: "r" };
      fetchMock.mockResolvedValueOnce(new Response(null, { status }));
      await expect(getCurrentUser()).rejects.toMatchObject(toSignIn("nb"));
    },
  );

  it("is an error, not a sign-in, when the API is away", async () => {
    request.cookies = { tb_access: "good", tb_refresh: "r" };
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(getCurrentUser()).rejects.toMatchObject({ kind: "network" });
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(getCurrentUser()).rejects.toMatchObject({ kind: "server" });
  });

  it("is an error when the gate could not refresh, and the refresh token is not spent here", async () => {
    request.cookies = { tb_refresh: "r" };
    await expect(getCurrentUser()).rejects.toMatchObject({ kind: "network" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
