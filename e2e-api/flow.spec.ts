import { expect, type Page, test as base } from "@playwright/test";

import { newAccount } from "../e2e/support/account";
import { signOutItem } from "../e2e/support/shell";

const test = base.extend<{ apiURL: string }>({
  apiURL: ["", { option: true }],
});

const field = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function sessionCookies(page: Page) {
  const names = (await page.context().cookies()).map(({ name }) => name);
  return names.filter((name) => name.includes("tb_")).sort();
}
const bothCookies = ["__Host-tb_access", "__Host-tb_refresh"];

test("a new user signs up, signs out and signs in again", async ({
  page,
  request,
  apiURL,
}) => {
  // Any answer will do: the API says 403 to most things.
  await request.get(apiURL).catch(() => {
    throw new Error(
      `No answer from taskbuddy-api at ${apiURL}. Start it, or set API_BASE_URL.`,
    );
  });

  const account = { ...newAccount("flow"), lastName: "Ærlig-Ås" };
  const signedIn = page.getByText("Signed in as Kari Ærlig-Ås");

  // Sent to sign-in from the first page, and on to sign-up.
  await page.goto("/en");
  await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
  await page
    .getByRole("main")
    .getByRole("link", { name: "Create an account" })
    .click();
  await expect(button(page, "Create account")).toBeVisible();
  await field(page, "First name").fill(account.firstName);
  await field(page, "Last name").fill(account.lastName);
  await field(page, "E-mail").fill(account.email);
  await field(page, "Password").fill(account.password);
  await button(page, "Create account").click();
  await expect(page).toHaveURL("/en");
  await expect(signedIn).toBeVisible();
  expect(await sessionCookies(page)).toEqual(bothCookies);

  await (await signOutItem(page)).click();
  await expect(page).toHaveURL("/en/sign-in");
  expect(await sessionCookies(page)).toEqual([]);
  // Nor is the name left in the document, hidden.
  await expect(button(page, "Sign in")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.textContent),
  ).not.toContain("Ærlig-Ås");
  await page.goto("/en");
  await expect(page).toHaveURL("/en/sign-in?next=%2Fen");

  await field(page, "E-mail").fill(account.email);
  await field(page, "Password").fill(account.password);
  await button(page, "Sign in").click();
  await expect(page).toHaveURL("/en");
  await expect(signedIn).toBeVisible();
  expect(await sessionCookies(page)).toEqual(bothCookies);

  await page.reload();
  await expect(signedIn).toBeVisible();
});
