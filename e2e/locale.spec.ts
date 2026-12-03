import { expect, test } from "@playwright/test";

test.describe("with a Norwegian browser", () => {
  test.use({ locale: "nb-NO" });

  test("the start page opens in Norwegian", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/nb$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "nb");
    await expect(
      page.getByText("Den nye appen bygges på denne grenen."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Språk" })).toBeVisible();
  });
});

test.describe("with an English browser", () => {
  test.use({ locale: "en-US" });

  test("the start page opens in English", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByText("The new app is being built on this branch."),
    ).toBeVisible();
  });

  test("a chosen language is used on the next visit", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Language" }).click();
    await page.getByRole("menuitemradio", { name: "Norsk" }).click();
    await expect(page).toHaveURL(/\/nb$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "nb");

    // The browser still asks for English: only the remembered choice says nb.
    await page.goto("/");
    await expect(page).toHaveURL(/\/nb$/);
  });

  test("an unknown path gets the localized not-found page", async ({
    page,
  }) => {
    const response = await page.goto("/nb/finnes-ikke");
    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "nb");
    await expect(
      page.getByRole("heading", { name: "Fant ikke siden" }),
    ).toBeVisible();
  });

  test("a path without a locale keeps its query when redirected", async ({
    page,
  }) => {
    // The API's password-reset mail links to /reset-password?token=...
    await page.goto("/reset-password?token=abc");
    await expect(page).toHaveURL(/\/en\/reset-password\?token=abc$/);
  });
});
