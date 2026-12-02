// Run with `npm test` (Node's own test runner, no extra dependency).
// The last test talks to a real API and only runs when TASKBUDDY_TEST_API_URL
// points at one on this machine: http://localhost:8080 from the API's local profile.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildRegisterRequest,
  parseSignupForm,
  registerUser,
  REGISTRATION_FAILED_MESSAGE,
  REGISTRATION_NETWORK_MESSAGE,
} from "./signUpLogic.ts";

const validUser = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.test",
  password: "analytical1engine",
};

function formOf(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    formData.set(name, value);
  }
  return formData;
}

const validForm = () =>
  formOf({
    firstname: validUser.firstName,
    lastname: validUser.lastName,
    email: validUser.email,
    password: validUser.password,
  });

test("a correctly filled form passes validation", () => {
  const result = parseSignupForm(validForm());

  assert.equal(result.success, true);
  assert.deepEqual(result.data, validUser);
});

test("a form with a short password is refused with a message for that field", () => {
  const form = validForm();
  form.set("password", "short1");

  const result = parseSignupForm(form);

  assert.equal(result.success, false);
  const fieldErrors = result.error?.flatten().fieldErrors ?? {};
  assert.deepEqual(Object.keys(fieldErrors), ["password"]);
});

test("a password keeps the spaces the user typed", () => {
  const form = validForm();
  form.set("password", " analytical1engine ");

  const result = parseSignupForm(form);

  assert.equal(result.data?.password, " analytical1engine ");
});

test("a name of only spaces is refused, and a padded name is trimmed", () => {
  const blank = validForm();
  blank.set("firstname", "   ");
  assert.equal(parseSignupForm(blank).success, false);

  const padded = validForm();
  padded.set("firstname", "  Ada ");
  assert.equal(parseSignupForm(padded).data?.firstName, "Ada");
});

test("the request carries the two fields the API insists on", () => {
  assert.deepEqual(buildRegisterRequest(validUser), {
    ...validUser,
    username: "ada@example.test",
    displayName: "Ada Lovelace",
  });
});

test("the password reaches the API exactly as typed", async () => {
  let sentBody = "";
  const capture: typeof fetch = async (_url, init) => {
    sentBody = String(init?.body);
    return new Response(null, { status: 403 });
  };

  await registerUser(
    "http://api.invalid",
    { ...validUser, password: " analytical1engine " },
    capture,
  );

  assert.equal(JSON.parse(sentBody).password, " analytical1engine ");
});

test("an empty 403 from the API becomes a message, not a success", async () => {
  const emptyForbidden: typeof fetch = async () =>
    new Response(null, { status: 403 });

  const result = await registerUser(
    "http://api.invalid",
    validUser,
    emptyForbidden,
  );

  assert.deepEqual(result, { ok: false, message: REGISTRATION_FAILED_MESSAGE });
});

test("a 502 from the proxy is reported as the server being unreachable", async () => {
  const badGateway: typeof fetch = async () =>
    new Response("<html>Bad gateway</html>", { status: 502 });

  const result = await registerUser(
    "http://api.invalid",
    validUser,
    badGateway,
  );

  assert.deepEqual(result, {
    ok: false,
    message: REGISTRATION_NETWORK_MESSAGE,
  });
});

test("a network failure becomes a message about the connection", async () => {
  const offline: typeof fetch = async () => {
    throw new TypeError("fetch failed");
  };

  const result = await registerUser("http://api.invalid", validUser, offline);

  assert.deepEqual(result, {
    ok: false,
    message: REGISTRATION_NETWORK_MESSAGE,
  });
});

test("a 200 without tokens is not treated as a session", async () => {
  const noTokens: typeof fetch = async () => Response.json({});

  const result = await registerUser("http://api.invalid", validUser, noTokens);

  assert.equal(result.ok, false);
});

// This test creates an account, so it only ever runs against an API on this
// machine. Any other address is skipped, whatever the variable says.
const apiUrl = process.env.TASKBUDDY_TEST_API_URL;
const isLocalApi =
  !!apiUrl &&
  URL.canParse(apiUrl) &&
  ["localhost", "127.0.0.1"].includes(new URL(apiUrl).hostname);

test(
  "the real API accepts the request and returns a session",
  {
    skip: isLocalApi
      ? false
      : "TASKBUDDY_TEST_API_URL is not set to an API on localhost",
  },
  async () => {
    const user = { ...validUser, email: `signup-${Date.now()}@example.test` };

    const first = await registerUser(`${apiUrl}/api/auth/sign-up`, user);
    assert.equal(first.ok, true);
    assert.ok(first.ok && first.data.accessToken);
    assert.ok(first.ok && first.data.user.email === user.email);

    const again = await registerUser(`${apiUrl}/api/auth/sign-up`, user);
    assert.deepEqual(again, {
      ok: false,
      message: REGISTRATION_FAILED_MESSAGE,
    });
  },
);
