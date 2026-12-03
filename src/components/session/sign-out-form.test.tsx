import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { SignOutForm } from "./sign-out-form";
import { useSignOut } from "./use-sign-out";

// What the browser does with the post, the browser tests have. jsdom loads no
// other document, so the two calls that would are caught here: nothing but they
// may leave the page.
const posted = vi.fn<(form: HTMLFormElement) => void>();
const reload = vi.fn();

beforeEach(() => {
  posted.mockReset();
  reload.mockReset();
  vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(function (
    this: HTMLFormElement,
  ) {
    posted(this);
  });
  vi.stubGlobal("location", { reload });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.hidden = false;
  document.body.replaceChildren();
});

const inNorwegian = (children: ReactNode) => (
  <NextIntlClientProvider locale="nb" messages={null}>
    {children}
  </NextIntlClientProvider>
);

const texts = { signOut: "Out", signingOut: "Going" };
const theForm = () => screen.getByRole("button").closest("form")!;
/** False when the form held the post back. */
const submit = () => fireEvent.submit(theForm());

const comesBack = (persisted: boolean) =>
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted }));

/** Something that is no form, like an item in a menu. */
function MenuItem() {
  const { signOut, pending } = useSignOut();
  return (
    <button type="button" onClick={signOut}>
      {pending ? "Going" : "Out"}
    </button>
  );
}

it("is a form the browser can post without any script", () => {
  const html = renderToStaticMarkup(inNorwegian(<SignOutForm texts={texts} />));
  document.body.innerHTML = html;
  const form = document.querySelector("form")!;
  expect(form.getAttribute("method")).toBe("post");
  expect(form.getAttribute("action")).toBe("/nb/sign-out");
  expect(form.elements).toHaveLength(1);
  const [button] = form.elements;
  expect(button).toBeInstanceOf(HTMLButtonElement);
  expect((button as HTMLButtonElement).type).toBe("submit");
  expect(button?.hasAttribute("disabled")).toBe(false);
  expect(button?.textContent).toBe("Out");
});

it("lets the browser post it once, however often it is submitted", () => {
  render(inNorwegian(<SignOutForm texts={texts} />));
  expect(screen.getByRole("button").textContent).toBe("Out");
  expect(submit()).toBe(true);
  expect(screen.getByRole("button").textContent).toBe("Going");
  expect(submit()).toBe(false);
  expect(submit()).toBe(false);
  // The form posts itself: no other form is made for it.
  expect(posted).not.toHaveBeenCalled();
  expect(document.forms).toHaveLength(1);
});

it("posts a form of its own from something that is no form", () => {
  render(inNorwegian(<MenuItem />));
  expect(document.forms).toHaveLength(0);
  fireEvent.click(screen.getByRole("button"));

  expect(posted).toHaveBeenCalledTimes(1);
  const [[form]] = posted.mock.calls as [[HTMLFormElement]];
  expect(form.method).toBe("post");
  expect(form.getAttribute("action")).toBe("/nb/sign-out");
  expect(form.elements).toHaveLength(0);
  expect(form.parentElement).toBe(document.body);
  expect(screen.getByRole("button").textContent).toBe("Going");
});

it("posts once, however often it is asked", () => {
  render(inNorwegian(<MenuItem />));
  fireEvent.click(screen.getByRole("button"));
  fireEvent.click(screen.getByRole("button"));
  fireEvent.click(screen.getByRole("button"));
  expect(posted).toHaveBeenCalledTimes(1);
  expect(document.forms).toHaveLength(1);
});

it("has posted before its caller is gone, like a menu that closes", () => {
  const { unmount } = render(inNorwegian(<MenuItem />));
  fireEvent.click(screen.getByRole("button"));
  unmount();
  expect(posted).toHaveBeenCalledTimes(1);
  expect(posted.mock.calls[0]?.[0].isConnected).toBe(true);
});

// The window is the same for every test here, and the guard stays on it: what
// this cannot show is that there is none before anyone signed out.
it("hides and reloads a document the browser kept for its back button", () => {
  render(inNorwegian(<SignOutForm texts={texts} />));
  submit();
  // The first load can end after the click.
  comesBack(false);
  expect(document.body.hidden).toBe(false);
  expect(reload).not.toHaveBeenCalled();

  comesBack(true);
  expect(document.body.hidden).toBe(true);
  expect(reload).toHaveBeenCalledTimes(1);
});
