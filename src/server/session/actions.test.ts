// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { endSessionAction, signOutAction } from "./actions";

const cookieStore = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));

beforeEach(() => {
  cookieStore.set.mockReset();
});

function form(locale?: string): FormData {
  const data = new FormData();
  if (locale !== undefined) data.set("locale", locale);
  return data;
}

describe("signing out", () => {
  it("tells a script where to go, and does not redirect it", async () => {
    expect(await endSessionAction("nb")).toEqual({ goTo: "/nb/sign-in" });
    expect(cookieStore.set.mock.calls).toEqual([
      ["tb_access", "", expect.objectContaining({ maxAge: 0, path: "/" })],
      ["tb_refresh", "", expect.objectContaining({ maxAge: 0, path: "/" })],
    ]);
  });

  it.each([undefined, null, "", "de", "//evil.example", { a: 1 }])(
    "does not trust the script's locale %j",
    async (locale) => {
      expect(await endSessionAction(locale)).toEqual({ goTo: "/en/sign-in" });
      expect(cookieStore.set).toHaveBeenCalledTimes(2);
    },
  );

  it("deletes both cookies and goes to sign-in", async () => {
    await expect(signOutAction(form("nb"))).rejects.toMatchObject({
      digest: expect.stringMatching(/^NEXT_REDIRECT;\w+;\/nb\/sign-in;/),
    });
    expect(cookieStore.set.mock.calls).toEqual([
      ["tb_access", "", expect.objectContaining({ maxAge: 0, path: "/" })],
      ["tb_refresh", "", expect.objectContaining({ maxAge: 0, path: "/" })],
    ]);
  });

  it.each([undefined, "", "de", "//evil.example"])(
    "goes to the default language for the locale %j",
    async (locale) => {
      await expect(signOutAction(form(locale))).rejects.toMatchObject({
        digest: expect.stringMatching(/^NEXT_REDIRECT;\w+;\/en\/sign-in;/),
      });
      expect(cookieStore.set).toHaveBeenCalledTimes(2);
    },
  );
});
