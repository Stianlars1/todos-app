// @vitest-environment node
import { redirect } from "next/navigation";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ApiError } from "@/server/api/errors";

import { SidebarUser } from "./app-sidebar";
import type { UserMenuTexts } from "./user-menu";

const getCurrentUser = vi.hoisted(() => vi.fn());
vi.mock("@/server/session/current-user", () => ({ getCurrentUser }));

const texts: UserMenuTexts = {
  account: "Account",
  language: "Language",
  signOut: "Logout",
  theme: { trigger: "Theme", light: "Light", dark: "Dark", system: "System" },
};
const log = vi.spyOn(console, "error");

beforeEach(() => {
  getCurrentUser.mockReset();
  log.mockReset();
});
afterEach(() => {
  expect(getCurrentUser).toHaveBeenCalledTimes(1);
});

it("passes the name, the address and the initials on, and no picture", async () => {
  getCurrentUser.mockResolvedValueOnce({
    id: 1,
    email: "kari@example.test",
    firstName: "Kari",
    lastName: "Nordmann",
    profilePictureUrl: "https://pictures.example/1.png",
  });
  const { props } = await SidebarUser({ texts });
  expect(props.user).toEqual({
    name: "Kari Nordmann",
    email: "kari@example.test",
    initials: "KN",
  });
  expect(log).not.toHaveBeenCalled();
});

// The menu hides the fault from the user, so the log must have it: on a page
// that asks for no user itself, nothing else says that the API is away.
it.each([
  [
    new ApiError("network", {
      cause: new TypeError("fetch failed", {
        cause: new Error("getaddrinfo ENOTFOUND api.example"),
      }),
    }),
    "API call failed: network",
  ],
  [
    new ApiError("invalid_response", { status: 200 }),
    "API call failed: invalid_response (HTTP 200)",
  ],
  [
    new ApiError("refused", {
      status: 429,
      serverMessage: "Too many calls for kari@example.test",
    }),
    "API call failed: refused (HTTP 429)",
  ],
])(
  "shows the menu without the user, and logs one line with no more than the kind: %s",
  async (error, said) => {
    getCurrentUser.mockRejectedValueOnce(error);
    const { props } = await SidebarUser({ texts });
    expect(props.user).toBeNull();
    expect(log.mock.calls).toEqual([
      [`The sidebar is shown without the user. ${said}`],
    ]);
  },
);

it("lets the way to sign-in through, and logs nothing", async () => {
  getCurrentUser.mockImplementationOnce(async () => redirect("/en/sign-in"));
  await expect(SidebarUser({ texts })).rejects.toMatchObject({
    digest: expect.stringContaining("/en/sign-in"),
  });
  expect(log).not.toHaveBeenCalled();
});

it("lets an error that is not the API's through", async () => {
  getCurrentUser.mockRejectedValueOnce(new TypeError("a fault of ours"));
  await expect(SidebarUser({ texts })).rejects.toThrow("a fault of ours");
  expect(log).not.toHaveBeenCalled();
});
