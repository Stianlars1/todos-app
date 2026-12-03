// @vitest-environment node
import type { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";

import { fakeJwt } from "@/test/tokens";

import {
  clearSessionCookies,
  type CookieReader,
  type CookieWriter,
  forwardNoSession,
  forwardSession,
  readSession,
  writeSessionCookies,
} from "./cookies";

const now = 1_800_000_000;
const minute = 60;
const day = 24 * 60 * minute;

type Written = {
  name: string;
  value: string;
  options: Record<string, unknown>;
};

/** Keeps what was written, like the store of `cookies()` would. */
function recorder() {
  const written: Written[] = [];
  return {
    written,
    set(name: string, value: string, options: object) {
      written.push({ name, value, options: { ...options } });
    },
  };
}

function lifetimes(tokens: { accessToken: string; refreshToken: string }) {
  const store = recorder();
  writeSessionCookies(store, tokens);
  return store.written.map((cookie) => cookie.options.maxAge);
}

beforeEach(() => {
  vi.useFakeTimers({ now: now * 1000 });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("writing", () => {
  const tokens = {
    accessToken: fakeJwt({ exp: now + 60 * minute }),
    refreshToken: fakeJwt({ exp: now + 30 * day }),
  };

  it("writes host-only, http-only cookies outside production", () => {
    const store = recorder();
    writeSessionCookies(store, tokens);
    // toEqual on the whole list: an added `domain` or a third cookie fails.
    expect(store.written).toEqual([
      {
        name: "tb_access",
        value: tokens.accessToken,
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: false,
          maxAge: 59 * minute,
        },
      },
      {
        name: "tb_refresh",
        value: tokens.refreshToken,
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: false,
          maxAge: 30 * day,
        },
      },
    ]);
    expect(store.written.some((cookie) => "domain" in cookie.options)).toBe(
      false,
    );
  });

  it("is Secure with the __Host- prefix in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const store = recorder();
    writeSessionCookies(store, tokens);
    expect(
      store.written.map(({ name, options }) => [name, options.secure]),
    ).toEqual([
      ["__Host-tb_access", true],
      ["__Host-tb_refresh", true],
    ]);
  });

  it("gives NextResponse the header a browser accepts for __Host-", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = NextResponse.next();
    writeSessionCookies(response.cookies, tokens);
    const [access] = response.headers.getSetCookie();
    expect(access).toMatch(/^__Host-tb_access=/);
    expect(access).toContain("; Path=/;");
    expect(access).toContain("; Secure");
    expect(access).toContain("; HttpOnly");
    expect(access).toContain("; SameSite=lax");
    expect(access).not.toMatch(/domain/i);
  });

  it("fits both cookie stores of Next", () => {
    type ActionStore = Awaited<ReturnType<typeof cookies>>;
    expectTypeOf<ActionStore>().toExtend<CookieWriter>();
    expectTypeOf<ActionStore>().toExtend<CookieReader>();
    expectTypeOf<NextResponse["cookies"]>().toExtend<CookieWriter>();
    expectTypeOf<NextRequest["cookies"]>().toExtend<CookieReader>();
  });
});

describe("lifetimes", () => {
  it("never gives a negative lifetime", () => {
    expect(
      lifetimes({
        accessToken: fakeJwt({ exp: now + 30 }),
        refreshToken: fakeJwt({ exp: now - 5 }),
      }),
    ).toEqual([0, 0]);
  });

  it("gives whole seconds", () => {
    expect(
      lifetimes({
        accessToken: fakeJwt({ exp: now + 100.5 }),
        refreshToken: fakeJwt({ exp: now + 100.5 }),
      }),
    ).toEqual([40, 100]);
  });

  it.each([
    ["not a JWT", "opaque"],
    ["an empty payload", "a..c"],
    ["a payload that is not JSON", "a.!!!.c"],
    ["a payload that is not an object", `a.${btoa("null")}.c`],
    ["no exp", fakeJwt({ sub: "1" })],
    ["an exp that is a text", fakeJwt({ exp: String(now + day) })],
  ])("falls back to 5 minutes and 30 days: %s", (_, token) => {
    expect(lifetimes({ accessToken: token, refreshToken: token })).toEqual([
      5 * minute,
      30 * day,
    ]);
  });
});

describe("deleting", () => {
  it.each(["development", "production"])(
    "uses the attributes the cookies were written with (%s)",
    (environment) => {
      vi.stubEnv("NODE_ENV", environment);
      const written = recorder();
      writeSessionCookies(written, { accessToken: "a", refreshToken: "r" });
      const cleared = recorder();
      clearSessionCookies(cleared);

      expect(cleared.written).toEqual(
        written.written.map(({ name, options }) => ({
          name,
          value: "",
          options: { ...options, maxAge: 0, expires: 0 },
        })),
      );
    },
  );

  it("tells the browser to drop them", () => {
    const response = NextResponse.next();
    clearSessionCookies(response.cookies);
    const headers = response.headers.getSetCookie();
    expect(headers).toHaveLength(2);
    for (const header of headers) expect(header).toContain("Max-Age=0");
  });

  it("still does when Next writes the headers a second time", () => {
    // Next reads the proxy's cookies back and adds them to the response again.
    // It loses `Max-Age=0` on the way, which left an empty cookie behind.
    const first = NextResponse.next();
    clearSessionCookies(first.cookies);
    const second = NextResponse.next({ headers: first.headers });
    second.cookies.set("other", "1");
    const headers = second.headers.getSetCookie().slice(0, 2);
    expect(headers.map((header) => header.split("=")[0])).toEqual([
      "tb_access",
      "tb_refresh",
    ]);
    for (const header of headers) {
      expect(header).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    }
  });
});

describe("reading", () => {
  function requestWith(cookie: string) {
    return new NextRequest("http://localhost/en", { headers: { cookie } });
  }

  it("reads back what was written, under the names of the environment", () => {
    for (const environment of ["development", "production"]) {
      vi.stubEnv("NODE_ENV", environment);
      const response = NextResponse.next();
      writeSessionCookies(response.cookies, {
        accessToken: "a",
        refreshToken: "r",
      });
      expect(readSession(response.cookies)).toEqual({
        accessToken: "a",
        refreshToken: "r",
      });
    }
  });

  it("does not accept the unprefixed names in production", () => {
    // Another host under the same domain can set these, but not __Host- ones.
    vi.stubEnv("NODE_ENV", "production");
    expect(
      readSession(requestWith("tb_access=a; tb_refresh=r").cookies),
    ).toEqual({ accessToken: undefined, refreshToken: undefined });
  });

  it("takes an empty cookie for no cookie", () => {
    expect(readSession(requestWith("tb_access=; tb_refresh=").cookies)).toEqual(
      { accessToken: undefined, refreshToken: undefined },
    );
  });

  it("changes the cookies a request carries on to the render", () => {
    const request = requestWith("theme=dark; tb_refresh=old");
    forwardSession(request.cookies, { accessToken: "a", refreshToken: "r" });
    expect(request.headers.get("cookie")).toBe(
      "theme=dark; tb_refresh=r; tb_access=a",
    );
    forwardNoSession(request.cookies);
    expect(request.headers.get("cookie")).toBe("theme=dark");
  });
});
