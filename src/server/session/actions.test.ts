// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signOutAction } from "./actions";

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
