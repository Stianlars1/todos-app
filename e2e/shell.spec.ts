import {
  type BrowserContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

import { existingAccount, inStub, newAccount, signIn } from "./support/account";
import { stubURL } from "./support/addresses";
import { openUserMenu, signOutItem, userMenuButton } from "./support/shell";

const phone = { width: 375, height: 812 };
const expandedWidth = 256;
const collapsedWidth = 48;

// In English or Norwegian.
const toggle = (page: Page) =>
  page.getByRole("button", {
    name: /^(Toggle sidebar|Vis eller skjul sidemenyen)$/,
  });
const pages = (page: Page) => page.getByRole("navigation", { name: "Pages" });
const overview = (page: Page) =>
  pages(page).getByRole("link", { name: "Overview" });
const sheet = (page: Page) =>
  page.getByRole("dialog", { name: /^(Menu|Meny)$/ });
const main = (page: Page) => page.getByRole("main");
const signedIn = (page: Page) => page.getByText("Signed in as Kari Nordmann");
const signInHeading = (page: Page) =>
  page.getByRole("heading", { level: 1, name: "Sign in", exact: true });

/** All text in the document, also what is hidden in it. */
const textOf = (page: Page) =>
  page.evaluate(() => document.documentElement.textContent);

const sessionCookies = async (context: BrowserContext) =>
  (await context.cookies())
    .map(({ name }) => name)
    .filter((name) => name.includes("tb_"));

/** Where the page begins, which is where the sidebar ends. */
const contentLeft = (page: Page) =>
  main(page).evaluate((element) => element.getBoundingClientRect().left);

/** Collapses or expands the sidebar with its button. */
async function setExpanded(page: Page, expanded: boolean) {
  const width = expanded ? expandedWidth : collapsedWidth;
  // A click that lands before the page has hydrated does nothing: try again.
  await expect(async () => {
    if ((await contentLeft(page)) !== width) await toggle(page).click();
    await expect.poll(() => contentLeft(page), { timeout: 1000 }).toBe(width);
  }).toPass();
}

/** Opens the sidebar's sheet on a phone. */
async function openSheet(page: Page): Promise<Locator> {
  // A click that lands before the page has hydrated opens nothing: try again.
  // A sheet that is on its way out is still there for a moment, closed.
  await expect(async () => {
    if ((await sheet(page).count()) === 0) await toggle(page).click();
    await expect(sheet(page)).toHaveAttribute("data-state", "open", {
      timeout: 1000,
    });
  }).toPass();
  return sheet(page);
}

/** Moves the focus with the keyboard until it is there. */
async function tabTo(page: Page, target: Locator, stroke = "Tab") {
  const there = () =>
    target.evaluate((element) => element === document.activeElement);
  for (let press = 0; press < 6 && !(await there()); press += 1) {
    await page.keyboard.press(stroke);
  }
  await expect(target).toBeFocused();
}

test.describe("the shell", () => {
  test("says the address once for a user without a name", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request, {
      ...newAccount(),
      firstName: " ",
      lastName: " ",
    });
    await signIn(page, account);
    await expect(userMenuButton(page)).toHaveAccessibleName(
      `Account: ${account.email}`,
    );
    const menu = await openUserMenu(page);
    await expect(menu.getByText(account.email)).toHaveCount(1);
  });

  test("names the user in the menu at the foot of the sidebar", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await expect(userMenuButton(page)).toHaveAccessibleName(
      `Account: Kari Nordmann ${account.email}`,
    );
    await expect(userMenuButton(page)).toHaveText(
      `KNAccount: Kari Nordmann${account.email}`,
    );

    const menu = await openUserMenu(page);
    await expect(
      menu.getByText("Kari Nordmann", { exact: true }),
    ).toBeVisible();
    await expect(menu.getByText(account.email, { exact: true })).toBeVisible();

    // Also when there is only room for the initials, and in Norwegian.
    await page.keyboard.press("Escape");
    await setExpanded(page, false);
    await page.goto("/nb");
    await expect(userMenuButton(page)).toHaveAccessibleName(
      `Konto: Kari Nordmann ${account.email}`,
    );
  });

  test("shows initials, and never loads the picture the API has an address for", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const asked: string[] = [];
    page.on("request", (sent) => asked.push(sent.url()));
    // Nothing leaves this machine. Whoever asks gets a picture, so that it shows.
    await page.route(
      ({ origin }) => origin !== baseURL,
      (route) => route.fulfill({ path: "public/favicon-16x16.png" }),
    );
    await signIn(page, await existingAccount(request));
    await page.reload();
    await expect(userMenuButton(page)).toContainText("KN");
    // The menu opens when the page has hydrated: a picture would be on its way.
    await openUserMenu(page);

    // What the app was told.
    const access = (await context.cookies()).find(({ name }) =>
      name.endsWith("tb_access"),
    );
    const answer = await request.get(`${stubURL}/api/user/basic`, {
      headers: { authorization: `Bearer ${access?.value}` },
    });
    const { profilePictureUrl } = (await answer.json()) as {
      profilePictureUrl: string;
    };
    const { host } = new URL(profilePictureUrl);

    // Neither from there, nor through an address of the app with that one in it.
    expect(asked).not.toEqual([]);
    expect(
      asked.filter((url) => !url.startsWith(baseURL!) || url.includes(host)),
    ).toEqual([]);
    await expect(page.locator("img")).toHaveCount(0);
  });

  test("marks the page that is showing, and none on the 404, which keeps the shell", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
    await expect(overview(page)).toHaveAttribute("aria-current", "page");

    await page.goto("/en/no-such-page");
    await expect(
      main(page).getByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeVisible();
    await expect(overview(page)).toBeVisible();
    await expect(overview(page)).not.toHaveAttribute("aria-current");
    await expect(userMenuButton(page)).toHaveAccessibleName(
      `Account: Kari Nordmann ${account.email}`,
    );
  });

  test("the language is changed from the user menu, and holds", async ({
    page,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    const menu = await openUserMenu(page);
    await expect(menu.getByRole("group", { name: "Language" })).toBeVisible();
    await menu.getByRole("menuitemradio", { name: "Norsk" }).click();
    await expect(page).toHaveURL("/nb");
    await expect(page.locator("html")).toHaveAttribute("lang", "nb");
    const oversikt = page
      .getByRole("navigation", { name: "Sider" })
      .getByRole("link", { name: "Oversikt" });
    await expect(oversikt).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL("/nb");
    await expect(oversikt).toBeVisible();
    const again = await openUserMenu(page);
    await expect(
      again.getByRole("menuitemradio", { name: "Norsk" }),
    ).toBeChecked();
    await expect(
      again.getByRole("menuitemradio", { name: "English" }),
    ).not.toBeChecked();
    // And the next visit, which does not say which language it wants.
    await page.goto("/");
    await expect(page).toHaveURL("/nb");
  });

  test("the theme is changed from the user menu, and holds", async ({
    page,
    request,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await signIn(page, await existingAccount(request));
    const html = page.locator("html");
    await expect(html).not.toHaveClass(/\bdark\b/);

    const menu = await openUserMenu(page);
    await expect(menu.getByRole("group", { name: "Theme" })).toBeVisible();
    await menu.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(html).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(html).toHaveClass(/\bdark\b/);
    const again = await openUserMenu(page);
    await expect(
      again.getByRole("menuitemradio", { name: "Dark" }),
    ).toBeChecked();
    await again.getByRole("menuitemradio", { name: "Light" }).click();
    await expect(html).not.toHaveClass(/\bdark\b/);
  });

  test("signs out from the user menu", async ({ page, context, request }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedIn(page)).toBeVisible();
    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual([]);
    expect(await textOf(page)).not.toContain("Nordmann");
    await page.goto("/en");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
  });

  test("works with the keyboard alone", async ({ page, context, request }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedIn(page)).toBeVisible();

    // The first stop is a way past the sidebar.
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await expect(skip).toHaveCSS("padding", "8px 12px");
    await page.keyboard.press("Enter");
    await expect(main(page)).toBeFocused();

    // Backwards from the page: the bar's button, then the sidebar from its foot.
    await page.keyboard.press("Shift+Tab");
    await expect(toggle(page)).toBeFocused();
    // Enter does nothing before the page has hydrated: try again.
    await expect(async () => {
      if ((await contentLeft(page)) !== collapsedWidth) {
        await page.keyboard.press("Enter");
      }
      await expect
        .poll(() => contentLeft(page), { timeout: 1000 })
        .toBe(collapsedWidth);
    }).toPass();
    await expect(toggle(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => contentLeft(page)).toBe(expandedWidth);

    await page.keyboard.press("Shift+Tab");
    await expect(userMenuButton(page)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(overview(page)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.getByRole("link", { name: "TaskBuddy" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(userMenuButton(page)).toBeFocused();

    // The menu opens on its first choice, closes with Escape and gives the
    // focus back.
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(
      menu.getByRole("menuitemradio", { name: "English" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(
      menu.getByRole("menuitemradio", { name: "Norsk" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(userMenuButton(page)).toBeFocused();

    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await expect(
      menu.getByRole("menuitem", { name: "Logout", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/en/sign-in");
    expect(await sessionCookies(context)).toEqual([]);
  });

  test("stays collapsed after a reload, and nothing moves while the page loads", async ({
    page,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    expect(await contentLeft(page)).toBe(expandedWidth);
    await setExpanded(page, false);
    // The word is cut off, and the page is still named for a screen reader.
    await expect(overview(page)).toBeVisible();

    // From the first frame of the next document: every place the page begins.
    await page.addInitScript(() => {
      const seen = new Set<number>();
      Object.assign(window, { contentLefts: seen });
      const look = () => {
        const content = document.getElementById("content");
        if (content) seen.add(Math.round(content.getBoundingClientRect().left));
        requestAnimationFrame(look);
      };
      look();
    });
    const contentLefts = () =>
      page.evaluate(() => [
        ...(window as unknown as { contentLefts: Set<number> }).contentLefts,
      ]);

    await page.reload();
    // The menu opens when the page has hydrated, and then React has the state.
    await openUserMenu(page);
    await page.keyboard.press("Escape");
    expect(await contentLefts()).toEqual([collapsedWidth]);
    // And React knows: one click opens it.
    await toggle(page).click();
    await expect.poll(() => contentLeft(page)).toBe(expandedWidth);

    await page.reload();
    await openUserMenu(page);
    expect(await contentLefts()).toEqual([expandedWidth]);
  });

  for (const expanded of [true, false]) {
    test(`the user comes exactly where its skeleton was, ${expanded ? "expanded" : "collapsed"}`, async ({
      page,
      request,
    }) => {
      const account = await existingAccount(request);
      await signIn(page, account);
      await setExpanded(page, expanded);
      // Late enough to see the skeleton.
      await inStub(request, account, { late: 300 });

      // From the first frame of the next document: every place the skeleton and
      // the button have, and the round picture in them.
      await page.addInitScript(() => {
        const seen = { skeleton: new Set<string>(), user: new Set<string>() };
        Object.assign(window, { userPlaces: seen });
        const placeOf = (element: Element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return `${width} x ${height} at ${x}, ${y}`;
        };
        const look = () => {
          const user = "[data-slot=sidebar-footer] [data-slot=avatar]";
          const skeleton = "[data-slot=sidebar-footer] [data-slot=skeleton]";
          const picture = document.querySelector(`${user}, ${skeleton}`);
          if (picture) {
            seen[picture.matches(user) ? "user" : "skeleton"].add(
              `${placeOf(picture)}, in ${placeOf(picture.parentElement!)}`,
            );
          }
          requestAnimationFrame(look);
        };
        look();
      });
      await page.reload();
      // The menu opens when the page has hydrated, and then React has the state.
      await openUserMenu(page);
      const places = await page.evaluate(() => {
        const { skeleton, user } = (
          window as unknown as {
            userPlaces: Record<"skeleton" | "user", Set<string>>;
          }
        ).userPlaces;
        return { skeleton: [...skeleton], user: [...user] };
      });
      expect(places.skeleton).toHaveLength(1);
      expect(places.user).toEqual(places.skeleton);
    });
  }

  // Expanded, the link says its name itself, and a tooltip would say it twice.
  test("names a page in a tooltip only when the sidebar is collapsed", async ({
    page,
    request,
  }) => {
    const tooltip = page.locator("[data-slot=tooltip-content]");
    await signIn(page, await existingAccount(request));
    // The menu opens when the page has hydrated.
    await openUserMenu(page);
    await page.keyboard.press("Escape");
    await expect(userMenuButton(page)).toBeFocused();
    await tabTo(page, overview(page), "Shift+Tab");
    await expect(overview(page)).not.toHaveAttribute("aria-describedby");
    await expect(tooltip).toHaveCount(0);
    await overview(page).hover();
    await expect(tooltip).toHaveCount(0);

    await setExpanded(page, false);
    await tabTo(page, overview(page), "Shift+Tab");
    await expect(tooltip).toBeVisible();
    await expect(overview(page)).toHaveAttribute("aria-describedby");
    // Expanded again with the focus where it is, the tooltip goes.
    await page.keyboard.press("Control+b");
    await expect(tooltip).toHaveCount(0);
    await expect(overview(page)).toBeFocused();
  });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`logs no errors in the ${colorScheme} theme`, async ({
      page,
      request,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", ({ message }) => errors.push(message));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.emulateMedia({ colorScheme });
      await signIn(page, await existingAccount(request));
      const html = page.locator("html");
      await (colorScheme === "dark"
        ? expect(html).toHaveClass(/\bdark\b/)
        : expect(html).not.toHaveClass(/\bdark\b/));

      await openUserMenu(page);
      await page.keyboard.press("Escape");
      await setExpanded(page, false);
      await overview(page).hover();
      await expect(page.getByRole("tooltip")).toHaveText("Overview");
      await setExpanded(page, true);

      await page.setViewportSize(phone);
      await openSheet(page);
      await openUserMenu(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toBeHidden();

      await page.reload();
      await expect(signedIn(page)).toBeVisible();
      await openSheet(page);
      expect(errors).toEqual([]);
    });
  }

  test("when the API is away the shell stays, and its menu still signs out", async ({
    page,
    context,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await inStub(request, account, { away: true });
    await page.goto("/en");
    const ourFault = main(page).getByRole("heading", {
      name: "Something is wrong on our side.",
    });
    await expect(ourFault).toBeVisible();
    await expect(overview(page)).toBeVisible();
    await expect(userMenuButton(page)).toHaveAccessibleName("Account");

    // Trying again brings the user back in the sidebar too.
    await inStub(request, account, { away: false });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(signedIn(page)).toBeVisible();
    await expect(userMenuButton(page)).toHaveAccessibleName(
      `Account: Kari Nordmann ${account.email}`,
    );

    await inStub(request, account, { away: true });
    await page.reload();
    await expect(ourFault).toBeVisible();
    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    expect(await sessionCookies(context)).toEqual([]);
  });
});

test.describe("the shell at 375 px", () => {
  test.use({ viewport: phone });

  const sideways = (page: Page) =>
    page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });

  test("the sidebar is a sheet that holds the focus and gives it back", async ({
    page,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedIn(page)).toBeVisible();
    await expect(overview(page)).toBeHidden();
    expect(await contentLeft(page)).toBe(0);

    const dialog = await openSheet(page);
    await expect(overview(page)).toHaveAttribute("aria-current", "page");
    for (let stop = 0; stop < 6; stop += 1) {
      await expect(dialog.locator(":focus")).toHaveCount(1);
      await page.keyboard.press("Tab");
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(toggle(page)).toBeFocused();

    // A page chosen in the sheet is shown, not covered by it.
    await openSheet(page);
    await overview(page).click();
    await expect(dialog).toBeHidden();
  });

  test("one Escape closes the sheet, wherever the focus is in it", async ({
    page,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedIn(page)).toBeVisible();
    const brand = page.getByRole("link", { name: "TaskBuddy" });
    for (const stop of [brand, overview(page), userMenuButton(page)]) {
      const dialog = await openSheet(page);
      await tabTo(page, stop);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(toggle(page)).toBeFocused();
    }
  });

  // Safari gives a button no focus when it is clicked. A click from a script
  // gives it none anywhere.
  test("the focus goes to the button also when it did not have it before the sheet", async ({
    page,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedIn(page)).toBeVisible();
    await expect(page.locator(":focus")).toHaveCount(0);
    // A click that lands before the page has hydrated opens nothing: try again.
    await expect(async () => {
      if ((await sheet(page).count()) === 0) {
        await toggle(page).evaluate((button) =>
          (button as HTMLElement).click(),
        );
      }
      await expect(sheet(page)).toBeVisible({ timeout: 1000 });
    }).toPass();
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(toggle(page)).toBeFocused();
  });

  test("signs out from the sheet", async ({ page, context, request }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedIn(page)).toBeVisible();
    await openSheet(page);
    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual([]);
    expect(await textOf(page)).not.toContain("Nordmann");
    await page.goto("/en");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
  });

  test("nothing scrolls sideways, however long the name and the address are", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request, {
      ...newAccount("a-first-word-that-goes-on-and-on-before-the-address-ends"),
      firstName: "Maximiliana-Alexandrina",
      lastName:
        "Wolfeschlegelsteinhausenbergerdorffwelchevoralternwarengewissenhaft",
    });
    const name = `${account.firstName} ${account.lastName}`;
    /** Cut with an ellipsis, not let out of its box. */
    const isCut = (text: Locator) =>
      text.evaluate(
        (element) =>
          element.scrollWidth > element.clientWidth &&
          getComputedStyle(element).textOverflow === "ellipsis",
      );
    await signIn(page, account);

    for (const language of ["en", "nb"]) {
      await page.goto(`/${language}`);
      await expect(main(page).getByText(name)).toBeVisible();
      expect(await sideways(page)).toBe(0);

      await openSheet(page);
      expect(await sideways(page)).toBe(0);
      const button = userMenuButton(page);
      expect(await isCut(button.getByText(name, { exact: true }))).toBe(true);
      expect(
        await isCut(button.getByText(account.email, { exact: true })),
      ).toBe(true);

      const menu = await openUserMenu(page);
      expect(await sideways(page)).toBe(0);
      expect(await isCut(menu.getByText(name, { exact: true }))).toBe(true);
      expect(await isCut(menu.getByText(account.email, { exact: true }))).toBe(
        true,
      );
      const box = await menu.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(phone.width);
    }
  });
});
