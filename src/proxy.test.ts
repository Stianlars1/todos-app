// @vitest-environment node
import { readdirSync } from "node:fs";

import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";

import { config } from "./proxy";

// Which addresses the proxy is asked about. What it does with them is tested in
// server/session/gate.test.ts, and the two together in e2e/session.spec.ts.
const runsOn = (url: string) =>
  unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });

const publicFiles = readdirSync("public", {
  recursive: true,
  withFileTypes: true,
})
  // Finder makes these, and git ignores them by this name: see .gitignore.
  .filter((entry) => entry.isFile() && entry.name !== ".DS_Store")
  .map(({ parentPath, name }) => `${parentPath}/${name}`.slice("public".length))
  .sort();

describe("the proxy runs on", () => {
  it.each([
    "/",
    "/en",
    "/nb/boards",
    "/sign-in",
    // With a dot, and the forms in which Next gives out a page's data.
    "/en.rsc",
    "/nb.rsc",
    "/en/boards.rsc",
    "/en/boards.segments/_tree.segment.rsc",
    "/en/a.b",
    "/nb/x.txt",
    "/en/robots.txt",
    "/EN/boards.rsc",
    "/%65n/a.b",
    "/index.rsc",
    // The address that signs out, and what only looks like it.
    "/en/sign-out",
    "/nb/sign-out.rsc",
    // No page and no file: the proxy says so.
    "/api",
    "/api/x",
    "/trpc/x",
    "/x.y",
    "/robots.txt/x",
    "/goodbye/x.svg",
    "/favicon.ico.rsc",
    "/_nextish/x",
  ])("%s", (path) => {
    expect(runsOn(path)).toBe(true);
  });
});

describe("the proxy is not asked for", () => {
  it("finds the files in public/", () => {
    expect(publicFiles).toContain("/goodbye/goodbye_dark.svg");
  });

  // A new file in public/ must be added to the matcher: without that, the proxy
  // answers 404 for it.
  it.each([
    ...publicFiles,
    // Made from src/app.
    "/favicon.ico",
    "/apple-icon.png",
    "/manifest.webmanifest",
    "/robots.txt",
    "/_next/static/chunks/a.js",
    "/_next/image",
    "/_vercel/insights/script.js",
  ])("%s", (path) => {
    expect(runsOn(path)).toBe(false);
  });
});
