import { randomUUID } from "node:crypto";

import { type APIRequestContext, expect, type Page } from "@playwright/test";

import { stubURL } from "./addresses";

export type TestAccount = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

/**
 * Made up for one test. The first word of the address can make the stub API
 * fail: see `misbehave` in stub-api.mts.
 */
export function newAccount(firstWord = "person"): TestAccount {
  return {
    email: `${firstWord}-${randomUUID()}@example.test`,
    // Always has a letter and a digit.
    password: `a1-${randomUUID()}`,
    firstName: "Kari",
    lastName: "Nordmann",
  };
}

/** An account that exists in the stub API, made without the sign-up page. */
export async function existingAccount(
  request: APIRequestContext,
  account = newAccount(),
): Promise<TestAccount> {
  const response = await request.post(`${stubURL}/api/auth/sign-up`, {
    data: {
      ...account,
      username: account.email,
      displayName: `${account.firstName} ${account.lastName}`,
    },
  });
  expect(response.status()).toBe(200);
  return account;
}

/**
 * Asks the stub API how many times the account's session was refreshed. With
 * `away` it stops, or starts again, to answer whoever has the account's tokens.
 * With `late` it takes that many milliseconds to tell who the user is.
 */
export async function inStub(
  request: APIRequestContext,
  { email }: Pick<TestAccount, "email">,
  change: { away?: boolean; late?: number } = {},
): Promise<{ refreshes: number }> {
  const response = await request.post(`${stubURL}/stub/account`, {
    data: { email, ...change },
  });
  expect(response.status()).toBe(200);
  return (await response.json()) as { refreshes: number };
}

/** Signs in through the form, and leaves the browser on the app's first page. */
export async function signIn(
  page: Page,
  { email, password }: Pick<TestAccount, "email" | "password">,
): Promise<void> {
  await page.goto("/en/sign-in");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/en");
}
