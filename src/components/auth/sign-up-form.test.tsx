import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";

import type { AuthFormState, SignUpField } from "@/lib/auth-forms";

import { SignUpForm } from "./sign-up-form";

// The browser tests run with the bypass, so what happens with a site key is
// tested here. The action and Google are stand-ins.
const mocks = vi.hoisted(() => ({
  action: vi.fn<(previous: unknown, data: FormData) => Promise<unknown>>(),
  loadRecaptcha: vi.fn(async () => undefined),
  recaptchaToken: vi.fn<() => Promise<string | undefined>>(),
}));
vi.mock("@/server/auth/actions", () => ({ signUpAction: mocks.action }));
vi.mock("./recaptcha", () => ({
  loadRecaptcha: mocks.loadRecaptcha,
  recaptchaToken: mocks.recaptchaToken,
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useSearchParams: () => new URLSearchParams("next=/nb/boards"),
}));

const text = (title: string) => ({ title, description: `${title} text` });
const texts = {
  firstName: "First name",
  firstNamePlaceholder: "",
  lastName: "Last name",
  lastNamePlaceholder: "",
  email: "E-mail",
  emailPlaceholder: "",
  password: "Password",
  passwordPlaceholder: "",
  passwordHint: "Hint",
  submit: "Create",
  submitting: "Creating",
  errors: {
    firstNameRequired: "First name missing",
    lastNameRequired: "Last name missing",
    nameTooLong: "Name too long",
    nameHasBrackets: "Name has brackets",
    emailInvalid: "E-mail wrong",
    passwordTooShort: "Password too short",
    passwordTooSimple: "Password too simple",
    passwordTooLong: "Password too long",
  },
  alerts: {
    refused: text("Refused"),
    robot: text("Robot"),
    unavailable: text("Unavailable"),
    outdated: text("Outdated"),
    messageTitle: "Not created",
  },
};

const typed = {
  "First name": "Ola",
  "Last name": "Nordmann",
  "E-mail": "ola@example.test",
  Password: "taskbuddy1",
};

beforeEach(() => {
  vi.clearAllMocks();
  // Leaving for another address loads a document, which jsdom cannot do.
  window.history.replaceState(null, "", "/nb/sign-up");
  mocks.recaptchaToken.mockResolvedValue("made-up-token");
  mocks.action.mockResolvedValue({
    alert: { kind: "refused" },
  } satisfies AuthFormState<SignUpField>);
});

function show(siteKey: string | undefined) {
  const { unmount } = render(
    <NextIntlClientProvider locale="nb" messages={null}>
      <SignUpForm siteKey={siteKey} texts={texts} />
    </NextIntlClientProvider>,
  );
  for (const [label, value] of Object.entries(typed)) {
    fireEvent.input(screen.getByLabelText(label), { target: { value } });
  }
  return unmount;
}

const submit = () =>
  fireEvent.submit(screen.getByRole("button").closest("form")!);
const sent = () => mocks.action.mock.lastCall![1];

it("gets a token for every submit and sends it with the fields", async () => {
  show("made-up-key");
  expect(mocks.loadRecaptcha).toHaveBeenCalledWith("made-up-key");
  expect(mocks.recaptchaToken).not.toHaveBeenCalled();

  submit();
  await screen.findByText("Refused");
  expect(Object.fromEntries(sent())).toEqual({
    locale: "nb",
    next: "/nb/boards",
    firstName: "Ola",
    lastName: "Nordmann",
    email: "ola@example.test",
    password: "taskbuddy1",
    recaptchaToken: "made-up-token",
    fromScript: "1",
  });

  mocks.recaptchaToken.mockResolvedValue("another-token");
  submit();
  await waitFor(() => expect(mocks.action).toHaveBeenCalledTimes(2));
  expect(sent().get("recaptchaToken")).toBe("another-token");
});

it("sends the form without a token when there is none to get", async () => {
  mocks.recaptchaToken.mockResolvedValue(undefined);
  mocks.action.mockResolvedValue({ alert: { kind: "robot" } });
  show("made-up-key");
  submit();
  await screen.findByText("Robot");
  expect(sent().has("recaptchaToken")).toBe(false);
});

it("leaves Google out without a site key", async () => {
  show(undefined);
  submit();
  await screen.findByText("Refused");
  expect(mocks.loadRecaptcha).not.toHaveBeenCalled();
  expect(mocks.recaptchaToken).not.toHaveBeenCalled();
  expect(sent().has("recaptchaToken")).toBe(false);
});

it("marks the page for Google's badge, only while it is there", () => {
  const leave = show("made-up-key");
  expect(document.documentElement.dataset.recaptcha).toBe("");
  leave();
  expect(document.documentElement.dataset.recaptcha).toBeUndefined();
});

/** A token that the test hands over when it wants to. */
function slowToken() {
  let give = () => {};
  mocks.recaptchaToken.mockReturnValueOnce(
    new Promise((resolve) => (give = () => resolve("late-token"))),
  );
  return () => act(async () => give());
}

it("sends nothing when the page is left before there is a token", async () => {
  const giveToken = slowToken();
  const leave = show("made-up-key");
  submit();
  await waitFor(() => expect(mocks.recaptchaToken).toHaveBeenCalled());
  leave();
  await giveToken();
  expect(mocks.action).not.toHaveBeenCalled();
});

it("sends nothing when another document is on its way", async () => {
  const giveToken = slowToken();
  show("made-up-key");
  submit();
  await waitFor(() => expect(mocks.recaptchaToken).toHaveBeenCalled());
  // A click on a link to sign-in. The page is there until the next one is.
  fireEvent(window, new Event("beforeunload"));
  await giveToken();
  expect(mocks.action).not.toHaveBeenCalled();

  // The other document never came: the form can be sent again.
  submit();
  await screen.findByText("Refused");
  expect(mocks.action).toHaveBeenCalledTimes(1);
});

it("forgets what was typed when the browser puts the document away", async () => {
  show(undefined);
  submit();
  await screen.findByText("Refused");
  fireEvent(window, new Event("pagehide"));
  expect(screen.getByLabelText<HTMLInputElement>("Password").value).toBe("");
  expect(screen.queryByText("Refused")).toBeNull();
});

it("sends once when it is submitted twice at once", async () => {
  show(undefined);
  submit();
  submit();
  await screen.findByText("Refused");
  expect(mocks.action).toHaveBeenCalledTimes(1);
});
