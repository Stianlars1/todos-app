import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { SignOutForm } from "./sign-out-form";

// The browser tests have the rest, with the real action.
const endSession = vi.hoisted(() =>
  vi.fn<(locale: unknown) => Promise<{ goTo: string }>>(),
);
vi.mock("@/server/session/actions", () => ({
  endSessionAction: endSession,
  signOutAction: vi.fn(),
}));

/** An answer that the test gives when it wants to. */
function slowAnswer() {
  let give: (answer: { goTo: string }) => void = () => {};
  endSession.mockReturnValueOnce(new Promise((resolve) => (give = resolve)));
  // Another document is more than jsdom can load.
  return () => act(async () => give({ goTo: "#sign-in" }));
}

beforeEach(() => {
  endSession.mockReset();
  window.history.replaceState(null, "", "/nb");
});
afterEach(() => {
  document.body.hidden = false;
});

function show() {
  const texts = { signOut: "Out", signingOut: "Going", failed: "Failed" };
  return render(
    <NextIntlClientProvider locale="nb" messages={null}>
      <SignOutForm texts={texts} />
    </NextIntlClientProvider>,
  );
}

const submit = () =>
  fireEvent.submit(screen.getByRole("button").closest("form")!);

it("loads the page it is told to, also when the form is gone by then", async () => {
  const giveAnswer = slowAnswer();
  const { unmount } = show();
  submit();
  expect(screen.getByRole("button").textContent).toBe("Going");
  unmount();
  expect(window.location.hash).toBe("");
  await giveAnswer();
  expect(window.location.hash).toBe("#sign-in");
  expect(endSession.mock.calls).toEqual([["nb"]]);
});

it("asks once, however often it is submitted, also while the page loads", async () => {
  const giveAnswer = slowAnswer();
  show();
  act(() => {
    submit();
    submit();
  });
  await giveAnswer();
  submit();
  expect(endSession).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button").textContent).toBe("Going");
});

it("stays when the call fails, says so and can be tried again", async () => {
  endSession.mockRejectedValueOnce(new TypeError("fetch failed"));
  show();
  submit();
  expect((await screen.findByRole("alert")).textContent).toBe("Failed");
  expect(window.location.hash).toBe("");

  const giveAnswer = slowAnswer();
  submit();
  expect(screen.queryByRole("alert")).toBeNull();
  await giveAnswer();
  expect(window.location.hash).toBe("#sign-in");
});

it("hides a document that the browser kept for its back button", async () => {
  const giveAnswer = slowAnswer();
  show();
  submit();
  await giveAnswer();
  const comesBack = (persisted: boolean) =>
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted }));
  // The first load can end after the click.
  comesBack(false);
  expect(document.body.hidden).toBe(false);
  comesBack(true);
  expect(document.body.hidden).toBe(true);
});
