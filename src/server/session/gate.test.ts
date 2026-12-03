// @vitest-environment node
import { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { routing } from "@/i18n/routing";

import { withSession } from "./gate";

// The gate together with the app's real next-intl handler; only the API is
// made up, at the network.
const proxy = withSession(createMiddleware(routing));

type Answer = { status: number; body?: unknown } | "down";

const api = {
  /** Access tokens the API accepts. */
  accepted: new Set<string>(),
  /** Refresh tokens that work, once, and the pair each gives. */
  refreshable: new Map<string, { accessToken: string; refreshToken: string }>(),
  refreshAnswer: undefined as Answer | undefined,
  userAnswer: undefined as Answer | undefined,
  calls: [] as string[],
};

const user = {
  id: 1,
  email: "kari@example.test",
  firstName: "Kari",
  lastName: "Nordmann",
  profilePictureUrl: null,
  locale: null,
};

function respond(answer: Answer): Response {
  if (answer === "down") throw new TypeError("fetch failed");
  return answer.body === undefined
    ? new Response(null, { status: answer.status })
    : Response.json(answer.body, { status: answer.status });
}

async function fakeApi(input: URL, init: RequestInit): Promise<Response> {
  api.calls.push(input.pathname);
  if (input.pathname === "/api/user/basic") {
    if (api.userAnswer) return respond(api.userAnswer);
    const token = new Headers(init.headers).get("authorization");
    return [...api.accepted].some((accepted) => token === `Bearer ${accepted}`)
      ? respond({ status: 200, body: user })
      : respond({ status: 403 });
  }
  if (input.pathname === "/api/auth/refresh") {
    if (api.refreshAnswer) return respond(api.refreshAnswer);
    const { refreshToken } = JSON.parse(String(init.body)) as {
      refreshToken: string;
    };
    const pair = api.refreshable.get(refreshToken);
    api.refreshable.delete(refreshToken);
    return pair
      ? respond({ status: 200, body: { ...pair, user } })
      : respond({ status: 403 });
  }
  throw new Error(`Unexpected call: ${input.pathname}`);
}

// Refreshed pairs are remembered by the module, so every test has its own token.
let counter = 0;
let oldRefresh = "";
let fresh = { accessToken: "", refreshToken: "" };

beforeEach(() => {
  counter += 1;
  oldRefresh = `old-refresh-${counter}`;
  fresh = {
    accessToken: `new-access-${counter}`,
    refreshToken: `new-refresh-${counter}`,
  };
  api.accepted = new Set(["good-access", fresh.accessToken]);
  api.refreshable = new Map([[oldRefresh, fresh]]);
  api.refreshAnswer = undefined;
  api.userAnswer = undefined;
  api.calls = [];
  vi.stubEnv("API_BASE_URL", "http://localhost:8080");
  vi.stubGlobal("fetch", vi.fn(fakeApi));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

type Cookies = { access?: string; refresh?: string };

async function visit(
  path: string,
  { access, refresh }: Cookies = {},
  method = "GET",
  headers: Record<string, string> = {},
) {
  const cookie = [
    "theme=dark",
    access === undefined ? undefined : `tb_access=${access}`,
    refresh === undefined ? undefined : `tb_refresh=${refresh}`,
  ]
    .filter(Boolean)
    .join("; ");
  const response = await proxy(
    new NextRequest(`http://localhost:3210${path}`, {
      method,
      headers: { cookie, "accept-language": "en", ...headers },
    }),
  );
  const location = response.headers.get("location");
  return {
    status: response.status,
    redirectedTo: location?.replace("http://localhost:3210", "") ?? null,
    // What next-intl and the proxy tell Next to do with the request.
    continues: response.headers.has("x-middleware-next"),
    rewrittenTo: response.headers.get("x-middleware-rewrite"),
    forwardedCookie: response.headers.get("x-middleware-request-cookie"),
    cacheControl: response.headers.get("cache-control"),
    /** Session cookies on the response: name -> value, "" when deleted. */
    session: Object.fromEntries(
      response.cookies
        .getAll()
        .filter(({ name }) => name.startsWith("tb_"))
        .map(({ name, value, maxAge }) => [name, maxAge === 0 ? "" : value]),
    ),
  };
}

const freshCookies = () => ({
  tb_access: fresh.accessToken,
  tb_refresh: fresh.refreshToken,
});
const freshForwarded = () =>
  `theme=dark; tb_refresh=${fresh.refreshToken}; tb_access=${fresh.accessToken}`;
const deleted = { tb_access: "", tb_refresh: "" };

describe("a protected page", () => {
  it("is shown with an access cookie, without asking the API", async () => {
    const result = await visit("/en/boards", {
      access: "good-access",
      refresh: oldRefresh,
    });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual({});
    expect(api.calls).toEqual([]);
  });

  it.each([
    ["/en", "/en/sign-in?next=%2Fen"],
    ["/nb", "/nb/sign-in?next=%2Fnb"],
    [
      "/nb/boards/12?filter=mine&sort=due",
      "/nb/sign-in?next=%2Fnb%2Fboards%2F12%3Ffilter%3Dmine%26sort%3Ddue",
    ],
    ["/en/sign-in/more", "/en/sign-in?next=%2Fen%2Fsign-in%2Fmore"],
  ])("without a session %s goes to %s", async (path, target) => {
    const result = await visit(path);
    expect(result).toMatchObject({ status: 307, redirectedTo: target });
    expect(result.session).toEqual({});
    expect(api.calls).toEqual([]);
  });

  it("leaves out a next that the sign-in page would refuse", async () => {
    const result = await visit(`/en/boards?q=${"x".repeat(3000)}`);
    expect(result.redirectedTo).toBe("/en/sign-in");
  });

  it("is refreshed without an access cookie, for the browser and the render", async () => {
    const result = await visit("/en/boards", { refresh: oldRefresh });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual(freshCookies());
    expect(result.forwardedCookie).toBe(freshForwarded());
    expect(api.calls).toEqual(["/api/auth/refresh"]);
  });

  it("refreshes once for parallel requests", async () => {
    const results = await Promise.all(
      ["/en", "/en/boards", "/nb/boards"].map((path) =>
        visit(path, { refresh: oldRefresh }),
      ),
    );
    for (const result of results) {
      expect(result.session).toEqual(freshCookies());
    }
    expect(api.calls).toEqual(["/api/auth/refresh"]);
  });

  it.each([401, 403])(
    "goes to sign-in when the refresh gets %i, and keeps the cookies",
    async (status) => {
      api.refreshAnswer = { status };
      const result = await visit("/en/boards", { refresh: oldRefresh });
      expect(result.redirectedTo).toBe("/en/sign-in?next=%2Fen%2Fboards");
      expect(result.session).toEqual({});
    },
  );

  it.each<[string, Answer]>([
    ["no answer", "down"],
    ["a 503", { status: 503 }],
    ["an answer of another shape", { status: 200, body: {} }],
  ])("is let through when the refresh gets %s", async (_, answer) => {
    api.refreshAnswer = answer;
    const result = await visit("/en/boards", { refresh: oldRefresh });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual({});
    expect(result.forwardedCookie).toBe(`theme=dark; tb_refresh=${oldRefresh}`);
  });

  it("is let through when the API is not configured", async () => {
    vi.stubEnv("API_BASE_URL", "");
    const result = await visit("/en/boards", { refresh: oldRefresh });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual({});
  });

  it("takes an empty cookie for no cookie", async () => {
    const result = await visit("/en", { access: "", refresh: "" });
    expect(result.redirectedTo).toBe("/en/sign-in?next=%2Fen");
  });
});

describe.each(["/en/sign-in", "/nb/sign-in", "/en/sign-up", "/nb/sign-up"])(
  "the auth page %s",
  (page) => {
    const home = page.slice(0, 3);

    it("is shown without a session", async () => {
      const result = await visit(page);
      expect(result).toMatchObject({ continues: true, redirectedTo: null });
      expect(result.session).toEqual({});
      expect(api.calls).toEqual([]);
    });

    it("sends a signed-in user into the app", async () => {
      const result = await visit(page, { access: "good-access" });
      expect(result.redirectedTo).toBe(home);
      expect(result.session).toEqual({});
      expect(api.calls).toEqual(["/api/user/basic"]);
    });
  },
);

describe("an auth page with cookies", () => {
  it.each([
    ["/en/sign-in?next=/nb/boards%3Fsort%3Ddue", "/nb/boards?sort=due"],
    ["/en/sign-in?next=//evil.example", "/en"],
    ["/en/sign-in?next=https://evil.example", "/en"],
    ["/en/sign-in?next=/en/sign-in", "/en"],
    ["/en/sign-in?next=/en/a&next=/en/b", "/en"],
  ])("a signed-in user at %s goes to %s", async (path, target) => {
    const result = await visit(path, { access: "good-access" });
    expect(result.redirectedTo).toBe(target);
  });

  it("refreshes an expired session and puts the cookies on the redirect", async () => {
    const result = await visit("/en/sign-in?next=/en/boards", {
      refresh: oldRefresh,
    });
    expect(result.redirectedTo).toBe("/en/boards");
    expect(result.session).toEqual(freshCookies());
    expect(api.calls).toEqual(["/api/auth/refresh"]);
  });

  it("tries a refresh when the access token is rejected", async () => {
    const result = await visit("/en/sign-in", {
      access: "bad-access",
      refresh: oldRefresh,
    });
    expect(result.redirectedTo).toBe("/en");
    expect(result.session).toEqual(freshCookies());
  });

  it.each<[string, Cookies]>([
    ["both tokens are rejected", { access: "bad-access", refresh: "spent" }],
    ["the only token, access, is rejected", { access: "bad-access" }],
    ["the only token, refresh, is rejected", { refresh: "spent" }],
  ])("deletes both cookies when %s", async (_, cookies) => {
    const result = await visit("/en/sign-in", cookies);
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual(deleted);
    expect(result.forwardedCookie).toBe("theme=dark");
  });

  it("does not send a user around in a loop when the new token is rejected too", async () => {
    api.userAnswer = { status: 403 };
    const result = await visit("/en/sign-in", {
      access: "bad-access",
      refresh: oldRefresh,
    });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual(deleted);
  });

  it.each<[string, Answer]>([
    ["no answer", "down"],
    ["a 500", { status: 500 }],
    ["a 429", { status: 429 }],
  ])("is shown, cookies kept, when the check gets %s", async (_, answer) => {
    api.userAnswer = answer;
    const result = await visit("/en/sign-in", {
      access: "good-access",
      refresh: oldRefresh,
    });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual({});
    expect(api.calls).toEqual(["/api/user/basic"]);
  });

  it("is shown, cookies kept, when the refresh gets no answer", async () => {
    api.refreshAnswer = "down";
    for (const cookies of [
      { refresh: oldRefresh },
      { access: "bad-access", refresh: oldRefresh },
    ]) {
      const result = await visit("/en/sign-in", cookies);
      expect(result).toMatchObject({ continues: true, redirectedTo: null });
      expect(result.session).toEqual({});
    }
  });

  it("survives a token that cannot be sent in a header", async () => {
    const result = await visit("/en/sign-in", { access: "a%0Ab" });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual(deleted);
    expect(api.calls).toEqual([]);
  });
});

describe("methods", () => {
  it("redirects a HEAD like a GET", async () => {
    expect((await visit("/en", {}, "HEAD")).redirectedTo).toBe(
      "/en/sign-in?next=%2Fen",
    );
    expect(
      (await visit("/en/sign-in", { access: "good-access" }, "HEAD"))
        .redirectedTo,
    ).toBe("/en");
  });

  // How a server action is called: by the script, or by a form without one.
  const actions: [string, Record<string, string>][] = [
    ["by its id", { "next-action": "00ab", "content-type": "text/plain" }],
    [
      "from a form with parts",
      { "content-type": "multipart/form-data; boundary=x" },
    ],
  ];

  it.each(actions)("refreshes a server action, %s", async (_, headers) => {
    const result = await visit(
      "/en/boards",
      { refresh: oldRefresh },
      "POST",
      headers,
    );
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual(freshCookies());
    expect(result.forwardedCookie).toBe(freshForwarded());
  });

  it.each(actions)(
    "leaves a server action without a session alone, %s",
    async (_, headers) => {
      for (const cookies of [{}, { refresh: "spent" }]) {
        const result = await visit("/en/boards", cookies, "POST", headers);
        expect(result).toMatchObject({ continues: true, redirectedTo: null });
        expect(result.session).toEqual({});
        // A token that was rejected is not shown to the action, which would
        // take it for one the API could not be asked about.
        expect(result.forwardedCookie).toBe("theme=dark");
      }
    },
  );

  it.each<[string, Record<string, string>]>([
    ["POST", {}],
    ["POST", { "content-type": "application/json" }],
    ["POST", { "content-type": "text/plain;multipart/form-data" }],
    ["POST", { "content-type": "application/x-www-form-urlencoded" }],
    ["PUT", {}],
    ["PATCH", {}],
    ["DELETE", {}],
    ["OPTIONS", {}],
    // Only a POST is ever a server action.
    ["PUT", { "next-action": "00ab" }],
    ["PATCH", { "content-type": "multipart/form-data; boundary=x" }],
    ["DELETE", { "content-type": "application/x-www-form-urlencoded" }],
  ])(
    "sends a %s with %j and no session to sign-in, as a GET",
    async (method, headers) => {
      for (const cookies of [{}, { refresh: "spent" }]) {
        const result = await visit("/en/boards", cookies, method, headers);
        expect(result).toMatchObject({
          status: 303,
          redirectedTo: "/en/sign-in?next=%2Fen%2Fboards",
          continues: false,
        });
        expect(result.session).toEqual({});
      }
    },
  );

  it.each(["POST", "PUT", "DELETE"])(
    "lets a %s with a session through",
    async (method) => {
      const signedIn = { access: "good-access" };
      const result = await visit("/en/boards", signedIn, method);
      expect(result).toMatchObject({ continues: true, redirectedTo: null });

      const refreshed = await visit(
        "/en/boards",
        { refresh: oldRefresh },
        method,
      );
      expect(refreshed).toMatchObject({ continues: true, redirectedTo: null });
      expect(refreshed.session).toEqual(freshCookies());
    },
  );

  it.each<[string, string, Cookies]>([
    ["an auth page without a session", "/en/sign-in", {}],
    ["an auth page, signed in", "/en/sign-in", { access: "good-access" }],
    // The action may be writing a new session: the gate must not delete it.
    ["an auth page, refresh rejected", "/en/sign-in", { refresh: "spent" }],
    ["an auth page, access rejected", "/en/sign-in", { access: "bad-access" }],
  ])("leaves a POST alone: %s", async (_, path, cookies) => {
    const result = await visit(path, cookies, "POST");
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(result.session).toEqual({});
  });
});

// The handler there deletes the cookies. A session the gate renewed on the way
// would come back with its answer.
describe("the address that signs out", () => {
  it.each<[string, Cookies]>([
    ["a session", { access: "good-access", refresh: "any" }],
    ["an expired access cookie", { refresh: "any" }],
    ["a rejected access cookie", { access: "bad-access", refresh: "any" }],
    ["a rejected refresh cookie", { refresh: "spent" }],
    ["a rejected access cookie alone", { access: "bad-access" }],
  ])(
    "is left to its handler with %s: nothing asked, nothing changed",
    async (_, cookies) => {
      // A refresh cookie that would work, were it tried.
      const sent = {
        ...cookies,
        ...(cookies.refresh === "any" && { refresh: oldRefresh }),
      };
      const asSent = [
        "theme=dark",
        sent.access && `tb_access=${sent.access}`,
        sent.refresh && `tb_refresh=${sent.refresh}`,
      ];
      for (const path of ["/en/sign-out", "/nb/sign-out"]) {
        for (const method of ["POST", "GET"]) {
          const result = await visit(path, sent, method);
          expect(result).toMatchObject({
            continues: true,
            redirectedTo: null,
            rewrittenTo: null,
            forwardedCookie: asSent.filter(Boolean).join("; "),
            cacheControl: null,
          });
          expect(result.session).toEqual({});
        }
      }
      expect(api.calls).toEqual([]);
    },
  );

  // Nothing to delete. And Next shows the proxy /en/sign-out.rsc as this
  // address, and then renders a page for it: nobody gets there without a cookie.
  it.each<[string, Cookies]>([
    ["no cookie", {}],
    ["empty cookies", { access: "", refresh: "" }],
  ])(
    "goes to sign-in with %s, and not back here afterwards",
    async (_, cookies) => {
      for (const [method, status] of [
        ["POST", 303],
        ["GET", 307],
        ["HEAD", 307],
        ["PUT", 303],
      ] as const) {
        const result = await visit("/nb/sign-out", cookies, method);
        expect(result).toMatchObject({
          status,
          redirectedTo: "/nb/sign-in",
          continues: false,
          cacheControl: null,
        });
        expect(result.session).toEqual({});
      }
      expect(api.calls).toEqual([]);
    },
  );

  // Each of these is a page, or the data of one.
  it.each([
    "/en/sign-out.txt",
    "/en/sign-out/x",
    "/en/sign-out.segments/_tree.segment.rsc",
    "/en/sign-outs",
    "/en/x/sign-out",
    "/en/sign-out;x",
    "/en/sign-out%20",
    "/en/Sign-Out",
  ])("is that address alone, and %s is gated like a page", async (path) => {
    for (const method of ["GET", "POST"]) {
      const result = await visit(path, {}, method);
      expect(result).toMatchObject({ continues: false, rewrittenTo: null });
      expect(result.redirectedTo).toMatch(/^\/en\/sign-in(\?next=|$)/);
    }
    const expired = await visit(path, { refresh: oldRefresh }, "POST");
    expect(expired.session).toEqual(freshCookies());
    const spent = await visit(path, { refresh: "spent" }, "POST");
    expect(spent.redirectedTo).toMatch(/^\/en\/sign-in(\?next=|$)/);
  });

  it("is not where anyone is sent after signing in", async () => {
    const result = await visit("/en/sign-in?next=/en/sign-out", {
      access: "good-access",
    });
    expect(result.redirectedTo).toBe("/en");
  });
});

// A static page comes with `s-maxage`, and a shared cache that believes it
// would hand one user's tokens to the next.
describe("a response with session cookies is kept by no cache", () => {
  const refresh = () => ({ refresh: oldRefresh });

  it.each<[string, string, () => Cookies]>([
    ["a page that was refreshed", "/en/boards", refresh],
    ["a redirect into the app", "/en/sign-in", refresh],
    ["a redirect by next-intl", "/EN/boards", refresh],
    ["deleted cookies", "/en/sign-in", () => ({ refresh: "spent" })],
  ])("%s", async (_, path, cookies) => {
    const result = await visit(path, cookies());
    expect(result.session).not.toEqual({});
    expect(result.cacheControl).toBe("private, no-store");
  });

  it.each<[string, string, Cookies]>([
    ["a page with a session", "/en/boards", { access: "good-access" }],
    ["an auth page", "/en/sign-in", {}],
    ["a redirect to sign-in", "/en/boards", {}],
  ])("%s has none, and is left to Next", async (_, path, cookies) => {
    const result = await visit(path, cookies);
    expect(result.session).toEqual({});
    expect(result.cacheControl).toBeNull();
  });
});

describe("together with next-intl", () => {
  it.each([
    ["/", "/en"],
    ["/reset-password?token=abc", "/en/reset-password?token=abc"],
    ["/sign-in", "/en/sign-in"],
    ["/english", "/en/english"],
  ])("leaves %s to its redirect", async (path, target) => {
    const result = await visit(path, { refresh: oldRefresh });
    expect(result.redirectedTo).toBe(target);
    expect(result.session).toEqual({});
    expect(api.calls).toEqual([]);
  });

  it("keeps the new cookies when next-intl redirects", async () => {
    const result = await visit("/EN/boards", { refresh: oldRefresh });
    expect(result.redirectedTo).toBe("/en/boards");
    expect(result.session).toEqual(freshCookies());
  });

  it("keeps next-intl's own cookie next to the new ones", async () => {
    const response = await proxy(
      new NextRequest("http://localhost:3210/nb/boards", {
        headers: {
          cookie: `tb_refresh=${oldRefresh}`,
          "accept-language": "en",
        },
      }),
    );
    expect(response.cookies.getAll().map(({ name }) => name)).toEqual([
      "NEXT_LOCALE",
      "tb_access",
      "tb_refresh",
    ]);
  });

  // next-intl cleans a path before it reads the locale, and rewrites to what
  // came out. A spelling the gate does not read the same way would be a way in.
  it.each([
    "/en/",
    "/%65n/boards",
    "/e%6E/boards",
    "/EN/boards",
    "/%45N/boards",
    "//en/boards",
    "/en//boards",
    "/%09/en/boards",
    "/%0Aen/boards",
    "/e%0Dn/boards",
    "/en/%5Cboards",
    "/en%2Fboards",
    "/en/sign-in%2F..%2Fboards",
    "/en/sign-in;x",
    "/en/sign-in%00",
    "/en/sign-in%20",
    "/en/Sign-In",
    "/en/boards%E2%80%A8x",
    "/en/boards%E2%80%A9/sign-in",
    "/en/%E2%80%A8sign-in",
    "/en%E2%80%A8/sign-in",
    "/%E2%80%A8/en/boards",
  ])("no spelling reaches a page without a session: %s", async (path) => {
    const result = await visit(path);
    expect(result.redirectedTo).not.toBeNull();
    expect(result).toMatchObject({ continues: false, rewrittenTo: null });
  });

  // next-intl reads no further than a line or paragraph separator.
  it.each([
    ["/en/sign-in%E2%80%A8x", "/en/sign-in"],
    ["/en/sign-in%E2%80%A9/boards", "/en/sign-in"],
    ["/nb/sign-up/%E2%80%A8x", "/nb/sign-up"],
    ["/%65n/sign-in%E2%80%A8x", "/en/sign-in"],
  ])("takes %s for the page it is shown as, %s", async (path, page) => {
    const shown = await visit(path);
    expect(shown.rewrittenTo).toBe(`http://localhost:3210${page}`);

    const signedIn = await visit(path, { access: "good-access" });
    expect(signedIn.redirectedTo).toBe(page.slice(0, 3));
    expect(api.calls).toEqual(["/api/user/basic"]);
  });

  // Next would take the first part for a language and render a page for it.
  it.each([
    "/api",
    "/api/x",
    "/trpc/x",
    "/_next/x",
    "/_vercel",
    "/x.y",
    "/foo.bar/x",
    "/%61pi/x",
    "//api/x",
  ])("answers %s itself: there is no such page", async (path) => {
    for (const method of ["GET", "POST"]) {
      const result = await visit(path, { refresh: oldRefresh }, method);
      expect(result).toMatchObject({
        status: 404,
        continues: false,
        redirectedTo: null,
        rewrittenTo: null,
      });
      expect(result.session).toEqual({});
    }
    expect(api.calls).toEqual([]);
  });

  it.each(["/en/a.b", "/nb/x.txt", "/en/api/x", "/EN/a.b", "/%65n/a.b"])(
    "a dot is no way past the gate: %s",
    async (path) => {
      const result = await visit(path);
      expect(result.redirectedTo).toMatch(/^\/(en|nb)\/sign-in\?next=/);
    },
  );

  it("leaves a malformed path to Next, which answers with an error", async () => {
    const result = await visit("/en/%", { refresh: oldRefresh });
    expect(result).toMatchObject({ continues: true, redirectedTo: null });
    expect(api.calls).toEqual([]);
  });
});
