// @vitest-environment node
import { inspect } from "node:util";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeJwt } from "@/test/tokens";

import { signInAction, signUpAction } from "./actions";

const cookieStore = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));

const fetchMock =
  vi.fn<(url: URL | string, init: RequestInit) => Promise<Response>>();
const error = vi.spyOn(console, "error");

const password = "made-up-password-1";
const signInFields = { email: "ola@example.test", password };
const signUpFields = {
  firstName: "Ola",
  lastName: "Nordmann",
  ...signInFields,
  recaptchaToken: "made-up-recaptcha",
};
const { email, firstName, lastName } = signUpFields;

const expires = Math.floor(Date.now() / 1000) + 3600;
const session = {
  accessToken: fakeJwt({ sub: "1", exp: expires }),
  refreshToken: fakeJwt({ sub: "1", exp: expires + 1 }),
  user: {
    id: 1,
    email,
    firstName,
    lastName,
    profilePictureUrl: null,
    locale: null,
  },
};

beforeEach(() => {
  cookieStore.set.mockReset();
  fetchMock.mockReset();
  error.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_BASE_URL", "https://api.example.test");
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "made-up-secret");
  vi.stubEnv("NEXT_PUBLIC_RECAPTCHA_SITE_KEY", "made-up-key");
  vi.stubEnv("E2E_RECAPTCHA_BYPASS", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const api = (body: BodyInit | null, init?: ResponseInit) =>
  fetchMock.mockResolvedValueOnce(new Response(body, init));
const apiAccepts = () => api(JSON.stringify(session));
const google = (changes: Record<string, unknown> = {}) =>
  fetchMock.mockResolvedValueOnce(
    Response.json({
      success: true,
      score: 0.9,
      action: "signup",
      hostname: "app.taskbuddy.dev",
      ...changes,
    }),
  );

/** What the API was sent in the last call. */
const sent = () => {
  const [url, init] = fetchMock.mock.lastCall!;
  return { url: String(url), body: JSON.parse(String(init.body)) as unknown };
};

/** Where the action sends the visitor; fails when it answers instead. */
async function destination(result: Promise<unknown>): Promise<string> {
  const reason = await result.then(
    (state) => {
      throw new Error(`No redirect, but ${JSON.stringify(state)}`);
    },
    (thrown: unknown) => thrown as { digest?: string },
  );
  // NEXT_REDIRECT;replace;/en;303;
  const [name, type, path] = reason.digest?.split(";") ?? [];
  if (name !== "NEXT_REDIRECT") throw reason;
  expect(type).toBe("replace");
  return path!;
}

const forms = [
  {
    name: "signing in",
    submit: (changes: Record<string, string> = {}) =>
      signInAction({}, form({ ...signInFields, ...changes })),
    beforeApi: () => undefined,
    values: { email },
  },
  {
    name: "signing up",
    submit: (changes: Record<string, string> = {}) =>
      signUpAction({}, form({ ...signUpFields, ...changes })),
    beforeApi: () => void google(),
    values: { email, firstName, lastName },
  },
];

describe.each(forms)("$name", ({ submit, beforeApi, values }) => {
  it("stores both tokens in cookies and goes to the first page", async () => {
    beforeApi();
    apiAccepts();
    expect(await destination(submit({ locale: "nb" }))).toBe("/nb");
    expect(cookieStore.set.mock.calls.map(([, value]) => value)).toEqual([
      session.accessToken,
      session.refreshToken,
    ]);
    for (const [, , options] of cookieStore.set.mock.calls) {
      expect(options).toMatchObject({ httpOnly: true, sameSite: "lax" });
    }
  });

  it.each([
    ["/nb/boards?week=2#top", "/nb/boards?week=2#top"],
    ["https://evil.example/", "/en"],
    ["//evil.example", "/en"],
    ["/\\evil.example", "/en"],
    ["/en/sign-in", "/en"],
    ["", "/en"],
  ])("with next=%j goes to %s", async (next, path) => {
    beforeApi();
    apiAccepts();
    expect(await destination(submit({ locale: "en", next }))).toBe(path);

    // The form's script is told the same, and loads the page itself.
    cookieStore.set.mockClear();
    beforeApi();
    apiAccepts();
    expect(await submit({ locale: "en", next, fromScript: "1" })).toEqual({
      goTo: path,
    });
    expect(cookieStore.set).toHaveBeenCalledTimes(2);
  });

  it("does not let the form say where to go", async () => {
    beforeApi();
    apiAccepts();
    expect(
      await submit({ locale: "nb", fromScript: "1", goTo: "//evil.example" }),
    ).toEqual({ goTo: "/nb" });
  });

  it.each(["xx", "//evil.example", ""])(
    "does not trust the locale %j",
    async (locale) => {
      beforeApi();
      apiAccepts();
      expect(await destination(submit({ locale }))).toBe("/en");
    },
  );

  it.each([
    ["an empty 403", () => api(null, { status: 403 })],
    ["an empty 401", () => api(null, { status: 401 })],
    ["an empty 400", () => api(null, { status: 400 })],
    ["an empty 409", () => api(null, { status: 409 })],
  ])("is refused with %s", async (_, answer) => {
    beforeApi();
    answer();
    expect(await submit()).toEqual({ alert: { kind: "refused" }, values });
    expect(cookieStore.set).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it.each([400, 422])(
    "shows the API's own words about the fields (%i)",
    async (status) => {
      beforeApi();
      fetchMock.mockResolvedValueOnce(
        Response.json({ message: "This address is blocked." }, { status }),
      );
      expect(await submit()).toEqual({
        alert: { kind: "message", text: "This address is blocked." },
        values,
      });
    },
  );

  // The API writes English only, and we have a text in the visitor's language.
  it.each([
    [401, "refused"],
    [403, "refused"],
    [409, "refused"],
    [429, "unavailable"],
  ])(
    "has its own text for a %i, whatever the API says",
    async (status, kind) => {
      beforeApi();
      fetchMock.mockResolvedValueOnce(
        Response.json({ message: "Some English sentence." }, { status }),
      );
      expect(await submit()).toEqual({ alert: { kind }, values });
    },
  );

  it.each([
    ["no network", () => fetchMock.mockRejectedValueOnce(new TypeError("x"))],
    ["a 500", () => api('{"message":"Boom"}', { status: 500 })],
    ["a 503", () => api("down", { status: 503 })],
    ["a 404, from a wrong address", () => api("not here", { status: 404 })],
    ["an empty 429", () => api(null, { status: 429 })],
    ["an answer of another shape", () => api('{"accessToken":"x"}')],
  ])("blames us for %s", async (_, answer) => {
    beforeApi();
    answer();
    expect(await submit()).toEqual({ alert: { kind: "unavailable" }, values });
    expect(cookieStore.set).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it("blames us when the API is not configured", async () => {
    vi.stubEnv("API_BASE_URL", undefined);
    beforeApi();
    expect(await submit()).toEqual({ alert: { kind: "unavailable" }, values });
  });

  it("checks the fields again and does not bother the API", async () => {
    expect(await submit({ email: " ola@ ", password: "" })).toEqual({
      fieldErrors: {
        email: "emailInvalid",
        password: expect.stringMatching(/^password/),
      },
      // As it was typed.
      values: { ...values, email: " ola@ " },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never answers with the password or logs it", async () => {
    beforeApi();
    // The API's client drops words that repeat what was sent.
    fetchMock.mockResolvedValueOnce(
      Response.json({ message: `Bad: ${password}` }, { status: 400 }),
    );
    const answers = [await submit()];
    beforeApi();
    fetchMock.mockRejectedValueOnce(new TypeError("failed"));
    answers.push(await submit());
    answers.push(await submit({ email: "" }));
    expect(inspect(answers, { depth: 10 })).not.toContain(password);
    expect(error).toHaveBeenCalled();
    expect(inspect(error.mock.calls, { depth: 10 })).not.toContain(password);
  });
});

describe("what the API is sent", () => {
  it("is a trimmed e-mail and the password as it is, on sign-in", async () => {
    apiAccepts();
    await destination(
      signInAction({}, form({ email: ` ${email} `, password: " a b " })),
    );
    expect(sent()).toEqual({
      url: "https://api.example.test/api/auth/sign-in",
      body: { email, password: " a b " },
    });
  });

  it("is the trimmed names as well, on sign-up", async () => {
    google();
    apiAccepts();
    await destination(
      signUpAction({}, form({ ...signUpFields, firstName: " Ola " })),
    );
    expect(sent()).toEqual({
      url: "https://api.example.test/api/auth/sign-up",
      body: {
        email,
        password,
        firstName,
        lastName,
        username: email,
        displayName: "Ola Nordmann",
      },
    });
  });
});

describe("the reCAPTCHA check on sign-up", () => {
  const values = { email, firstName, lastName };

  it("gets the form's token", async () => {
    google();
    apiAccepts();
    await destination(signUpAction({}, form(signUpFields)));
    expect(String(fetchMock.mock.calls[0]![1].body)).toContain(
      "response=made-up-recaptcha",
    );
  });

  it("keeps a robot from the API", async () => {
    google({ score: 0.1 });
    expect(await signUpAction({}, form(signUpFields))).toEqual({
      alert: { kind: "robot" },
      values,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("closes sign-up when the secret is missing", async () => {
    vi.stubEnv("RECAPTCHA_SECRET_KEY", undefined);
    expect(await signUpAction({}, form(signUpFields))).toEqual({
      alert: { kind: "unavailable" },
      values,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not made on sign-in", async () => {
    vi.stubEnv("RECAPTCHA_SECRET_KEY", undefined);
    apiAccepts();
    expect(await destination(signInAction({}, form(signInFields)))).toBe("/en");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
