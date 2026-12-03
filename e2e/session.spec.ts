import {
  type APIRequestContext,
  type BrowserContext,
  expect,
  type Page,
  type Request,
  type Route,
  test,
} from "@playwright/test";

import { existingAccount, inStub, newAccount, signIn } from "./support/account";
import { openUserMenu, signOutItem } from "./support/shell";

const accessCookie = "__Host-tb_access";
const refreshCookie = "__Host-tb_refresh";

async function sessionCookies(context: BrowserContext) {
  return Object.fromEntries(
    (await context.cookies())
      .filter(({ name }) => name.includes("tb_"))
      .map(({ name, value }) => [name, value]),
  );
}

/** What the browser does by itself when the hour of the access token is over. */
const expireAccess = (context: BrowserContext) =>
  context.clearCookies({ name: accessCookie });

/** Puts a token in the browser that the API does not know. */
async function spoil(context: BrowserContext, name: string) {
  const cookie = (await context.cookies()).find((one) => one.name === name);
  expect(cookie).toBeDefined();
  await context.addCookies([{ ...cookie!, value: "not.a.token" }]);
}

const signedInAs = (page: Page, name = "Kari Nordmann") =>
  page.getByText(`Signed in as ${name}`);
const signInHeading = (page: Page) =>
  page.getByRole("heading", { level: 1, name: "Sign in", exact: true });
const signOutButton = (page: Page) =>
  page.getByRole("button", { name: "Logout", exact: true });
const ourFault = (page: Page, language: "en" | "nb") =>
  page.getByRole("heading", {
    name:
      language === "en"
        ? "Something is wrong on our side."
        : "Noe er galt hos oss.",
  });

/** All text in the document, also what is hidden in it. */
const textOf = (page: Page) =>
  page.evaluate(() => document.documentElement.textContent);

const get = (
  request: APIRequestContext,
  path: string,
  headers: Record<string, string> = {},
) => request.get(path, { maxRedirects: 0, headers });

test.describe("without a session", () => {
  test("a page leads to sign-in, and back after signing in", async ({
    page,
    request,
  }) => {
    const { email, password } = await existingAccount(request);
    await page.goto("/nb?from=mail");
    await expect(page).toHaveURL("/nb/sign-in?next=%2Fnb%3Ffrom%3Dmail");
    await page.getByRole("textbox", { name: "E-post" }).fill(email);
    await page.getByRole("textbox", { name: "Passord" }).fill(password);
    await page.getByRole("button", { name: "Logg inn" }).click();
    await expect(page).toHaveURL("/nb?from=mail");
    await expect(page.getByText("Logget inn som Kari Nordmann")).toBeVisible();
  });

  test("an unknown path leads to sign-in, and then to the localized 404", async ({
    page,
    request,
  }) => {
    const { email, password } = await existingAccount(request);
    await page.goto("/en/no-such-page");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen%2Fno-such-page");
    await page.getByRole("textbox", { name: "E-mail" }).fill(email);
    await page.getByRole("textbox", { name: "Password" }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL("/en/no-such-page");
    await expect(
      page.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  });

  // With a dot, a path looks like a file. Next gives out the data of a page at
  // the page's address with ".rsc" after it.
  for (const path of [
    "/en.rsc",
    "/nb.rsc",
    "/en/boards.rsc",
    "/en/boards.segments/_tree.segment.rsc",
    "/en/a.b",
    "/nb/x.txt",
    "/%65n/a.b",
  ]) {
    test(`${path} is not let past the gate`, async ({ request }) => {
      for (const asData of [false, true]) {
        const response = await get(request, path, asData ? { rsc: "1" } : {});
        expect(response.status()).toBe(307);
        expect(response.headers().location).toMatch(
          /^\/(en|nb)\/sign-in\?next=/,
        );
      }
    });
  }

  for (const [path, type] of [
    ["/favicon.ico", "image/x-icon"],
    ["/favicon-16x16.png", "image/png"],
    ["/apple-icon.png", "image/png"],
    ["/goodbye/goodbye_dark.svg", "image/svg+xml"],
    ["/manifest.webmanifest", "application/manifest+json"],
    ["/robots.txt", "text/plain"],
  ] as const) {
    test(`${path} is served`, async ({ request }) => {
      const response = await get(request, path);
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain(type);
    });
  }

  for (const path of ["/api/x", "/trpc/x", "/x.y", "/foo.bar/x"]) {
    test(`${path} is a 404 and not a page`, async ({ request }) => {
      const response = await get(request, path);
      expect(response.status()).toBe(404);
      expect(await response.text()).toBe("Not found");
    });
  }
});

test.describe("with a session", () => {
  test("the sign-in page leads to the first page", async ({
    page,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await page.goto("/en/sign-in");
    await expect(page).toHaveURL("/en");
    await expect(signedInAs(page)).toBeVisible();
  });

  test("everyone sees their own name, and no cache may keep it", async ({
    page,
    browser,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    const response = await page.goto("/en");
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["cache-control"]).not.toContain("s-maxage");
    await expect(signedInAs(page)).toBeVisible();

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await signIn(
      otherPage,
      await existingAccount(request, { ...newAccount(), firstName: "Ola" }),
    );
    await otherPage.reload();
    await expect(signedInAs(otherPage, "Ola Nordmann")).toBeVisible();
    await expect(signedInAs(otherPage)).toHaveCount(0);
    await other.close();

    // The gate takes an access cookie at its word, so a made-up one gets the part
    // of the page that is the same for everyone.
    const shell = await get(request, "/en", {
      cookie: `${accessCookie}=made.up.token`,
    });
    expect(shell.status()).toBe(200);
    const html = await shell.text();
    expect(html).toContain("The new app is being built on this branch.");
    expect(html).not.toContain("Nordmann");
  });

  test("an expired access token is renewed once, for all requests at a time", async ({
    page,
    context,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    const before = await sessionCookies(context);
    await expireAccess(context);

    const others = await Promise.all([context.newPage(), context.newPage()]);
    const pages = [page, ...others];
    const [answers] = await Promise.all([
      Promise.all(Array.from({ length: 5 }, () => get(context.request, "/en"))),
      ...pages.map((one) => one.goto("/en")),
    ]);
    for (const answer of answers) expect(answer.status()).toBe(200);
    for (const one of pages) {
      await expect(one).toHaveURL("/en");
      await expect(signedInAs(one)).toBeVisible();
    }
    expect(await inStub(request, account)).toEqual({ refreshes: 1 });

    const after = await sessionCookies(context);
    expect(Object.keys(after).sort()).toEqual([accessCookie, refreshCookie]);
    expect(after[refreshCookie]).not.toBe(before[refreshCookie]);
    // And the new pair is one that works.
    await expireAccess(context);
    await page.reload();
    await expect(signedInAs(page)).toBeVisible();
    expect(await inStub(request, account)).toEqual({ refreshes: 2 });
  });

  test("a refresh token that is rejected leads to sign-in, and is deleted", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expireAccess(context);
    await spoil(context, refreshCookie);
    await page.goto("/en?from=mail");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen%3Ffrom%3Dmail");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual({});
  });

  test("an access token that is rejected is renewed on the way", async ({
    page,
    context,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await spoil(context, accessCookie);
    await page.goto("/en");
    await expect(signedInAs(page)).toBeVisible();
    await expect(page).toHaveURL("/en");
    expect(await inStub(request, account)).toEqual({ refreshes: 1 });
  });

  test("two tokens that are rejected lead to sign-in, and it stays there", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await spoil(context, accessCookie);
    await spoil(context, refreshCookie);
    const documents: string[] = [];
    page.on("request", (sent) => {
      if (sent.isNavigationRequest()) documents.push(sent.url());
    });
    await page.goto("/en");
    await expect(signInHeading(page)).toBeVisible();
    await expect(page).toHaveURL("/en/sign-in");
    expect(await sessionCookies(context)).toEqual({});

    await page.reload();
    await expect(signInHeading(page)).toBeVisible();
    await expect(page).toHaveURL("/en/sign-in");
    expect(documents.length).toBeLessThanOrEqual(3);
  });
});

test.describe("signing out", () => {
  /**
   * Looks for the name in every frame of every document from now on, also in what
   * is there and not shown: Next keeps a page it navigates away from, hidden.
   */
  async function watchForName(page: Page) {
    let seen = false;
    await page.exposeFunction("sawName", () => {
      seen = true;
    });
    const watch = () => {
      const { sawName } = window as unknown as { sawName: () => void };
      const look = () => {
        if (document.documentElement?.textContent.includes("Kari Nordmann")) {
          sawName();
        }
        requestAnimationFrame(look);
      };
      look();
    };
    await page.addInitScript(watch);
    await page.evaluate(watch);
    return { seen: () => seen, forget: () => (seen = false) };
  }

  const isSignOut = (sent: Request) => sent.method() === "POST";

  /** Holds the sign-out back until the test lets it go. */
  async function holdSignOut(page: Page) {
    let letGo = () => {};
    const held = new Promise<void>((resolve) => (letGo = resolve));
    await page.route("**", async (route) => {
      if (isSignOut(route.request())) await held;
      await route.fallback();
    });
    return letGo;
  }

  test("deletes the session, and the back button does not bring the page back", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const name = await watchForName(page);
    await expect.poll(name.seen).toBe(true);
    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual({});
    expect(await textOf(page)).not.toContain("Nordmann");

    name.forget();
    // Slowly, so that a page from the browser's memory would have time to show.
    await page.route(/\/en(\?.*)?$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });
    await page.goBack();
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
    await expect(signInHeading(page)).toBeVisible();
    expect(name.seen()).toBe(false);

    await page.goto("/en");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
    await page.reload();
    await expect(signInHeading(page)).toBeVisible();
  });

  test("leaves no session when the same request renews it", async ({
    page,
    context,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await expect(signedInAs(page)).toBeVisible();
    await expireAccess(context);
    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    // The proxy did renew it, and the new pair is gone too.
    expect(await inStub(request, account)).toEqual({ refreshes: 1 });
    expect(await sessionCookies(context)).toEqual({});
    await page.goto("/en");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
  });

  test("works when the API is away", async ({ page, context, request }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await expect(signedInAs(page)).toBeVisible();
    await inStub(request, account, { away: true });
    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    expect(await sessionCookies(context)).toEqual({});
  });

  test("does one thing when it is clicked twice", async ({ page, request }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const faults: string[] = [];
    page.on("pageerror", ({ message }) => faults.push(message));
    page.on("console", (message) => {
      if (message.type() === "error") faults.push(message.text());
    });
    let sent = 0;
    page.on("request", (one) => {
      if (isSignOut(one)) sent += 1;
    });
    await (await signOutItem(page)).dblclick();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    // Also not in a page that is hidden.
    const errorPages = await page
      .locator("h1", { hasText: "Something is wrong" })
      .count();
    expect({ sent, faults, errorPages }).toEqual({
      sent: 1,
      faults: [],
      errorPages: 0,
    });
  });

  test("ends on sign-in also when the page is left meanwhile", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const letGo = await holdSignOut(page);
    await (await signOutItem(page)).click();
    await openUserMenu(page);
    await page.getByRole("menuitemradio", { name: "Norsk" }).click();
    await expect(page.getByText("Logget inn som Kari Nordmann")).toBeVisible();
    await expect(page).toHaveURL("/nb");

    letGo();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual({});
    expect(await textOf(page)).not.toContain("Nordmann");
  });

  for (const [fault, answer] of [
    ["is lost on its way", (route: Route) => route.abort()],
    ["fails on the server", (route: Route) => route.fulfill({ status: 500 })],
  ] as const) {
    test(`says so when it ${fault}, and can be tried again`, async ({
      page,
      context,
      request,
    }) => {
      await signIn(page, await existingAccount(request));
      await expect(signedInAs(page)).toBeVisible();
      const before = await sessionCookies(context);
      await page.route("**", (route) =>
        isSignOut(route.request()) ? answer(route) : route.fallback(),
      );
      await (await signOutItem(page)).click();
      await expect(page.getByRole("main").getByRole("alert")).toHaveText(
        "We couldn't sign you out. Reload the page and try again.",
      );
      await expect(page).toHaveURL("/en");
      await expect(signedInAs(page)).toBeVisible();
      expect(await sessionCookies(context)).toEqual(before);

      await page.unrouteAll();
      await (await signOutItem(page)).click();
      await expect(page).toHaveURL("/en/sign-in");
      expect(await sessionCookies(context)).toEqual({});
    });
  }

  test("keeps the language", async ({ page, request }) => {
    await signIn(page, await existingAccount(request));
    await page.goto("/nb");
    await (await signOutItem(page, "Logg ut")).click();
    await expect(page).toHaveURL("/nb/sign-in");
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    for (const expired of [false, true]) {
      test(`works${expired ? ", also when the same request renews the session" : ""}`, async ({
        page,
        context,
        request,
      }) => {
        const account = await existingAccount(request);
        await signIn(page, account);
        if (expired) await expireAccess(context);
        await signOutButton(page).click();
        await expect(page).toHaveURL("/en/sign-in");
        expect(await inStub(request, account)).toEqual({
          refreshes: expired ? 1 : 0,
        });
        expect(await sessionCookies(context)).toEqual({});
      });
    }
  });
});

test.describe("when the API is away", () => {
  test("the page says so, keeps the session and can be tried again", async ({
    page,
    context,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    const before = await sessionCookies(context);
    await inStub(request, account, { away: true });

    await page.goto("/nb");
    await expect(ourFault(page, "nb")).toBeVisible();
    await expect(page).toHaveURL("/nb");
    const retry = page.getByRole("button", { name: "Prøv igjen" });
    await retry.click();
    await expect(retry).toBeVisible();
    await expect(ourFault(page, "nb")).toBeVisible();
    expect(await sessionCookies(context)).toEqual(before);

    await inStub(request, account, { away: false });
    await retry.click();
    await expect(page.getByText("Logget inn som Kari Nordmann")).toBeVisible();
    await expect(ourFault(page, "nb")).toHaveCount(0);
  });

  test("so does a page whose session had to be renewed", async ({
    page,
    context,
    request,
  }) => {
    const account = await existingAccount(request);
    await signIn(page, account);
    await expireAccess(context);
    const before = await sessionCookies(context);
    await inStub(request, account, { away: true });

    await page.goto("/en");
    await expect(ourFault(page, "en")).toBeVisible();
    expect(await sessionCookies(context)).toEqual(before);

    await inStub(request, account, { away: false });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(signedInAs(page)).toBeVisible();
    expect(await inStub(request, account)).toEqual({ refreshes: 1 });
  });

  // On a shared computer, the session would be there for the next one.
  for (const expired of [false, true]) {
    test(`the user can still sign out${expired ? ", also when the session had to be renewed" : ""}`, async ({
      page,
      context,
      request,
    }) => {
      const account = await existingAccount(request);
      await signIn(page, account);
      if (expired) await expireAccess(context);
      await inStub(request, account, { away: true });
      await page.goto("/nb");
      await expect(ourFault(page, "nb")).toBeVisible();

      await page.getByRole("button", { name: "Logg ut", exact: true }).click();
      await expect(page).toHaveURL("/nb/sign-in");
      expect(await sessionCookies(context)).toEqual({});

      await inStub(request, account, { away: false });
      await page.goto("/nb");
      await expect(page).toHaveURL("/nb/sign-in?next=%2Fnb");
    });
  }
});
