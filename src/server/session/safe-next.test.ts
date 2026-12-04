// @vitest-environment node
import { describe, expect, it } from "vitest";

import { safeNext } from "./safe-next";

describe("a path inside the app", () => {
  it.each([
    "/",
    "/en",
    "/nb/boards/12",
    "/en/boards?filter=mine&sort=due#task-4",
    "/boards",
    // Not the auth pages, only a name that starts like one.
    "/en/sign-in-help",
    "/en/boards/sign-in",
    "/en/sign-out-help",
    "/en/boards/sign-out",
    // An address or a backslash in the query or the fragment leads nowhere.
    "/en/search?q=https://example.com//x",
    "/en/search?q=a%5Cb%2F%2Fc",
    "/en/search?q=100%",
    "/en#//evil.example",
    "/en/list/a%2Fb",
    "/en/100%25",
    "/en/%C3%B8l/%E2%82%AC",
  ])("is kept as it is: %s", (value) => {
    expect(safeNext(value)).toBe(value);
  });

  it("is returned the way the browser would read it", () => {
    expect(safeNext("/en/øl")).toBe("/en/%C3%B8l");
    expect(safeNext("/en/a/../b")).toBe("/en/b");
  });
});

describe("what leads out of the app is refused", () => {
  it.each([
    "https://evil.example",
    "https://evil.example/en",
    "HTTPS:/evil.example",
    "//evil.example",
    "///evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\\/evil.example",
    "/en\\..\\..\\/evil.example",
    // Stripped by the URL parser, which leaves "//evil.example".
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r/evil.example",
    "\t//evil.example",
    " //evil.example",
    "/\u0000/evil.example",
    "/en\t/boards",
    "/en/sign-in\u2028x",
    "/en/boards\u2029",
    "/en/search?q=a\u2028b",
    "/en#\u2029",
    // Dot segments that resolve to "//evil.example".
    "/.//evil.example",
    "/..//evil.example",
    "/en/..//evil.example",
    "/%2e//evil.example",
    "/en/%2E%2e//evil.example",
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "\u0001javascript:alert(1)",
    "data:text/html,x",
    "en/boards",
    "?next=/en",
    "",
  ])("%j", (value) => {
    expect(safeNext(value)).toBeNull();
  });

  it.each([
    "/%2Fevil.example",
    "/%2f%2fevil.example",
    "/%5Cevil.example",
    "/%5c/evil.example",
    "/%09/evil.example",
    "/%0a/evil.example",
    "/%00/evil.example",
    "/.%2F/evil.example",
    "/en/..%2F/evil.example",
    "/en%2F..%2F%2Fevil.example",
    "/%252Fevil.example",
    "/%25252Fevil.example",
    "/%255Cevil.example",
    "/%2509/evil.example",
    "/%252e%252f/evil.example",
    // A broken sequence further on does not stop a lenient decoder.
    "/%252Fevil.example/%25",
    // Line and paragraph separators, where next-intl stops reading a path.
    "/en/sign-in%E2%80%A8x",
    "/en/boards%e2%80%a9",
    "/en/sign-in%25E2%2580%25A8x",
    "/en/boards%2525E2%252580%2525A9",
    "/en/sign-in%E2%80%25A8x",
    // Encoded more often than any real address.
    `/%${"25".repeat(50)}2Fevil.example`,
  ])("also when it only does so after decoding: %s", (value) => {
    expect(safeNext(value)).toBeNull();
  });
});

describe("other values are refused", () => {
  it.each([
    [undefined],
    [null],
    [12],
    [{}],
    // A repeated parameter.
    [["/en", "/nb"]],
    [["/en"]],
  ])("%j", (value) => {
    expect(safeNext(value)).toBeNull();
  });

  it("a very long one", () => {
    expect(safeNext(`/en?q=${"x".repeat(1000)}`)).not.toBeNull();
    expect(safeNext(`/en?q=${"x".repeat(2000)}`)).toBeNull();
    // Short as written, long once it is encoded for a header.
    expect(safeNext(`/en/${"ø".repeat(1000)}`)).toBeNull();
  });

  it("a path the server answers with an error", () => {
    expect(safeNext("/en/100%")).toBeNull();
    expect(safeNext("/en/%ff")).toBeNull();
  });

  it.each([
    "/en/sign-in",
    "/nb/sign-up",
    "/en/sign-in/",
    "/en/sign-in?next=/en",
    "/en/sign-up#top",
    "/en/./sign-in",
    "/en/boards/../sign-in",
    "/en//sign-in",
    "/EN/sign-in",
    "/en/%73ign-in",
    "/en/%2573ign-in",
    "/en%2Fsign-in",
    // Without a locale next-intl adds one, and the result is the same page.
    "/sign-in",
    "/sign-up?next=/en",
  ])("an auth page, which would be a loop: %s", (value) => {
    expect(safeNext(value)).toBeNull();
  });

  it.each([
    "/en/sign-out",
    "/nb/sign-out/",
    "/en/sign-out?x=1",
    "/EN/sign-out",
    "/en/%73ign-out",
    "/en/boards/../sign-out",
    "/sign-out",
  ])("the address that signs out, which has no page: %s", (value) => {
    expect(safeNext(value)).toBeNull();
  });
});
