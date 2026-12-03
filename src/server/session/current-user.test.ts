// @vitest-environment node
import { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { routing } from "@/i18n/routing";

import { getCurrentUser } from "./current-user";
import { withSession } from "./gate";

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

// The gate lets an action through whatever it finds out about the session, and
// the action sees only the cookies the gate hands on.
describe("the current user in a server action, behind the gate", () => {
  const proxy = withSession(createMiddleware(routing));

  /** Calls an action that asks who the user is, the way Next does. */
  async function callAction(sent: Record<string, string>) {
    const cookie = Object.entries(sent).map((pair) => pair.join("="));
    const response = await proxy(
      new NextRequest("http://localhost:3210/en/boards", {
        method: "POST",
        headers: { cookie: cookie.join("; "), "next-action": "00ab" },
      }),
    );
    expect(response.headers.get("x-middleware-next")).toBe("1");
    // Next takes these headers for the request's own. One that is in the first
    // and has no value is gone.
    expect(response.headers.get("x-middleware-override-headers")).toBeTruthy();
    const handedOn = response.headers.get("x-middleware-request-cookie") ?? "";
    request.cookies = Object.fromEntries(
      handedOn
        .split("; ")
        .filter(Boolean)
        .map((pair) => pair.split("=") as [string, string]),
    );
    const action = async () => {
      "use server";
      return { name: (await getCurrentUser("en")).firstName };
    };
    return { result: action(), setCookies: response.headers.getSetCookie() };
  }

  it.each([401, 403])(
    "goes to sign-in when the refresh gets %i, and the browser keeps its cookies",
    async (status) => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status }));
      const call = await callAction({ tb_refresh: `rejected-${status}` });
      await expect(call.result).rejects.toMatchObject(toSignIn("en"));
      expect(call.setCookies.join()).not.toContain("tb_");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it.each<[string, () => void]>([
    ["no answer", () => fetchMock.mockRejectedValueOnce(new TypeError("x"))],
    [
      "a 503",
      () =>
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 })),
    ],
  ])("is an error when the refresh gets %s", async (_, answer) => {
    answer();
    const call = await callAction({ tb_refresh: "perhaps-fine" });
    await expect(call.result).rejects.toMatchObject({ kind: "network" });
    expect(call.setCookies.join()).not.toContain("tb_");
  });

  it("is the user when the refresh gave a new pair", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ accessToken: "new", refreshToken: "newer", user }),
    );
    fetchMock.mockResolvedValueOnce(Response.json(user));
    const call = await callAction({ tb_refresh: "good" });
    expect(await call.result).toEqual({ name: "Kari" });
  });
});
