import { expect, test, type Page } from "@playwright/test";

const light = "rgb(243, 244, 246)";
const dark = "rgb(2, 8, 23)";

const background = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

async function choose(page: Page, name: string) {
  await page.getByRole("button", { name: "Theme" }).click();
  await page.getByRole("menuitemradio", { name }).click();
}

test.describe("theme", () => {
  test("follows the system until a theme is chosen", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await background(page)).toBe(dark);

    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    expect(await background(page)).toBe(light);
  });

  test("a chosen theme is remembered across a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await background(page)).toBe(light);

    await choose(page, "Dark");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await background(page)).toBe(dark);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await background(page)).toBe(dark);

    await choose(page, "System");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    expect(await background(page)).toBe(light);
  });

  test("the stored theme is applied before the app's scripts run", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    // Without the app's scripts nothing hydrates: only the inline script in
    // the document can have set the class.
    let blocked = 0;
    await page.route("**/_next/static/**/*.js", (route) => {
      blocked += 1;
      return route.abort();
    });
    await page.goto("/");
    expect(blocked).toBeGreaterThan(0);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await background(page)).toBe(dark);
  });

  test("the wordmark is set in Inter and the text in Geist", async ({
    page,
  }) => {
    await page.goto("/");
    const family = (selector: string) =>
      page.evaluate(
        (s) => getComputedStyle(document.querySelector(s)!).fontFamily,
        selector,
      );
    expect(await family("h1")).toContain("Inter");
    expect(await family("body")).toContain("Geist");
  });
});
