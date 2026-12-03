import { expect, type Locator, type Page } from "@playwright/test";

/** The button at the foot of the sidebar, in English or Norwegian. */
export const userMenuButton = (page: Page) =>
  page.getByRole("button", { name: /^(Account|Konto)/ });

/**
 * Opens the user menu, which holds the language, the theme and sign-out. On a
 * phone the sidebar's sheet must be open first.
 */
export async function openUserMenu(page: Page): Promise<Locator> {
  const menu = page.getByRole("menu");
  // A click that lands before the page has hydrated opens nothing: try again.
  // A menu that is on its way out is still there for a moment, closed.
  await expect(async () => {
    if ((await menu.count()) === 0) await userMenuButton(page).click();
    await expect(menu).toHaveAttribute("data-state", "open", { timeout: 1000 });
  }).toPass();
  return menu;
}

/** The line in the user menu that signs out. Opens the menu to find it. */
export async function signOutItem(
  page: Page,
  name: "Logout" | "Logg ut" = "Logout",
): Promise<Locator> {
  const menu = await openUserMenu(page);
  return menu.getByRole("menuitem", { name, exact: true });
}
