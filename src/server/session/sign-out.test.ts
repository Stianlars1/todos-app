// @vitest-environment node
import { describe, expect, it } from "vitest";

import { signOut } from "./sign-out";

const here = "http://localhost:3210";

/** What a browser sends with a form on a page of the app. */
const fromThisApp = {
  host: "localhost:3210",
  origin: here,
  "sec-fetch-site": "same-origin",
};

function post(headers: Record<string, string>, locale = "en") {
  const response = signOut(new Headers(headers), locale);
  return {
    status: response.status,
    location: response.headers.get("location"),
    cacheControl: response.headers.get("cache-control"),
    setCookie: response.headers.getSetCookie(),
  };
}

const bothDeleted = [
  expect.stringMatching(
    /^tb_access=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; HttpOnly; SameSite=lax$/,
  ),
  expect.stringMatching(
    /^tb_refresh=; Path=\/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; HttpOnly; SameSite=lax$/,
  ),
];

describe("a post from a page of the app", () => {
  it.each(["en", "nb"])(
    "deletes both cookies and goes to sign-in in the language of the path, %s",
    (locale) => {
      expect(post(fromThisApp, locale)).toEqual({
        status: 303,
        location: `/${locale}/sign-in`,
        cacheControl: "no-store",
        setCookie: bothDeleted,
      });
    },
  );

  it.each<[string, Record<string, string>]>([
    [
      "a browser that says nothing about the site",
      { host: "localhost:3210", origin: here },
    ],
    [
      "a browser that will not name the origin",
      {
        host: "localhost:3210",
        origin: "null",
        "sec-fetch-site": "same-origin",
      },
    ],
    [
      "a browser that sends no origin",
      { host: "localhost:3210", "sec-fetch-site": "same-origin" },
    ],
    [
      "a proxy that names the host it was asked for",
      {
        host: "behind.example:3000",
        "x-forwarded-host": "app.taskbuddy.dev, behind.example:3000",
        origin: "https://app.taskbuddy.dev",
        "sec-fetch-site": "same-origin",
      },
    ],
  ])("is taken from %s", (_, headers) => {
    expect(post(headers)).toMatchObject({
      status: 303,
      setCookie: bothDeleted,
    });
  });
});

describe("a post from anywhere else", () => {
  it.each<[string, Record<string, string>]>([
    [
      "another site",
      {
        host: "localhost:3210",
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
    ],
    [
      "another site, by a browser that says nothing about the site",
      { host: "localhost:3210", origin: "https://evil.example" },
    ],
    [
      "another site, whatever the origin says",
      { ...fromThisApp, "sec-fetch-site": "cross-site" },
    ],
    [
      "another host under the same domain",
      {
        host: "app.taskbuddy.dev",
        origin: "https://app.taskbuddy.dev",
        "sec-fetch-site": "same-site",
      },
    ],
    ["no page at all", { ...fromThisApp, "sec-fetch-site": "none" }],
    [
      "another port",
      { host: "localhost:3210", origin: "http://localhost:4000" },
    ],
    [
      "a host that only ends like this one",
      { host: "localhost:3210", origin: "http://evil.localhost:3210" },
    ],
    [
      "the host behind the proxy, when the proxy names another",
      {
        host: "localhost:3210",
        "x-forwarded-host": "app.taskbuddy.dev",
        origin: here,
      },
    ],
    [
      "a sandboxed frame in an old browser",
      { host: "localhost:3210", origin: "null" },
    ],
    ["an origin that is no address", { host: "localhost:3210", origin: "x" }],
    ["a request without a host", { origin: here }],
    ["a request that says nothing", { host: "localhost:3210" }],
  ])("is refused, and changes no cookie: %s", (_, headers) => {
    expect(post(headers)).toEqual({
      status: 403,
      location: null,
      cacheControl: "no-store",
      setCookie: [],
    });
  });
});

describe("the language in the path", () => {
  it.each(["de", "EN", "", "en/x", "//evil.example", "https://evil.example"])(
    "is one the app has, or there is no such address: %j",
    (locale) => {
      expect(post(fromThisApp, locale)).toEqual({
        status: 404,
        location: null,
        cacheControl: "no-store",
        setCookie: [],
      });
    },
  );
});
