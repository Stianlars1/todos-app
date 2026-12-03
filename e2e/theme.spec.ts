import { expect, test, type Page } from "@playwright/test";

import { existingAccount, signIn } from "./support/account";
import { userMenuButton } from "./support/shell";

const light = { background: "rgb(243, 244, 246)", text: "rgb(26, 32, 41)" };
const dark = { background: "rgb(2, 8, 23)", text: "rgb(233, 239, 247)" };

const colors = (page: Page) =>
  page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return { background: style.backgroundColor, text: style.color };
  });

async function choose(page: Page, name: string) {
  const item = page.getByRole("menuitemradio", { name });
  // A click that lands before the page has hydrated opens nothing: try again.
  await expect(async () => {
    if (!(await item.isVisible())) {
      await userMenuButton(page).click();
    }
    await expect(item).toBeVisible({ timeout: 1000 });
  }).toPass();
  await item.click();
}

test.describe("theme", () => {
  test.beforeEach(async ({ page, request }) => {
    await signIn(page, await existingAccount(request));
  });

  test("follows the system until a theme is chosen", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await colors(page)).toEqual(dark);

    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    expect(await colors(page)).toEqual(light);
  });

  test("a chosen theme is remembered across a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await colors(page)).toEqual(light);

    await choose(page, "Dark");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await colors(page)).toEqual(dark);

    await page.reload();
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await colors(page)).toEqual(dark);

    await choose(page, "System");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    expect(await colors(page)).toEqual(light);
  });

  test("a chosen light theme wins over a dark system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await choose(page, "Light");
    await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    expect(await colors(page)).toEqual(light);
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
    expect(await colors(page)).toEqual(dark);
  });

  test("destructive text is legible in both themes", async ({ page }) => {
    // shadcn/ui components colour destructive text with `text-destructive`.
    const destructiveText = () =>
      page.evaluate(() => {
        const probe = document.createElement("span");
        probe.className = "text-destructive";
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await destructiveText()).toBe("rgb(127, 29, 29)");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    expect(await destructiveText()).toBe("rgb(248, 113, 113)");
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

    // The declared family is not enough: the font files must have loaded.
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts]
        .filter((face) => face.status === "loaded")
        .map((face) => face.family.replaceAll('"', ""));
    });
    // Exact names: "Inter Fallback" and "GeistSans Fallback" are local system
    // fonts and load even when the real files do not.
    expect(loaded).toContain("Inter");
    expect(loaded).toContain("GeistSans");
  });
});
