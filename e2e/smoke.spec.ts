import { expect, test } from "@playwright/test";

import { existingAccount, signIn } from "./support/account";

test("the app answers and names itself", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await signIn(page, await existingAccount(request));
  await page.goto("/");

  await expect(page).toHaveTitle(/TaskBuddy/);
  await expect(
    page.getByRole("heading", { level: 1, name: "TaskBuddy" }),
  ).toBeVisible();
  const fontFamily = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  );
  expect(fontFamily).toContain("Geist");
  expect(errors).toEqual([]);
});
