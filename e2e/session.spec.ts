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
import { port } from "./support/addresses";
import { signOutItem, userMenuButton } from "./support/shell";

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
    // Beside and under the address that signs out.
    "/en/sign-out/x",
    "/nb/sign-out.txt",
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

  // The address that signs out is no page, and Next shows it to the proxy also
  // for /en/sign-out.rsc, which it then takes for the data of a page.
  for (const path of ["/en/sign-out", "/en/sign-out.rsc", "/nb/sign-out.rsc"]) {
    test(`${path} is no way past the gate either`, async ({ request }) => {
      const signIn = `${path.slice(0, 3)}/sign-in`;
      for (const asData of [false, true]) {
        const response = await get(request, path, asData ? { rsc: "1" } : {});
        expect(response.status()).toBe(307);
        expect(response.headers().location).toBe(signIn);
      }
      const posted = await request.post(path, { maxRedirects: 0 });
      expect(posted.status()).toBe(303);
      expect(posted.headers().location).toBe(signIn);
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
   * With `at`, only while the address of the document ends with it.
   */
  async function watchForName(page: Page, at = "") {
    let seen = false;
    await page.exposeFunction("sawName", () => {
      seen = true;
    });
    const watch = (where: string) => {
      const { sawName } = window as unknown as { sawName: () => void };
      const look = () => {
        if (
          location.pathname.endsWith(where) &&
          document.documentElement?.textContent.includes("Kari Nordmann")
        ) {
          sawName();
        }
        requestAnimationFrame(look);
      };
      look();
    };
    await page.addInitScript(watch, at);
    await page.evaluate(watch, at);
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

  // Only the new document ends the old one. Until it is there, the old one must
  // not stand at the address of sign-in with the user's data in it, hidden.
  for (const late of [25, 300]) {
    test(`shows nothing of the user at sign-in when the new document is ${late} ms late`, async ({
      page,
      context,
      request,
    }) => {
      await signIn(page, await existingAccount(request));
      await expect(signedInAs(page)).toBeVisible();
      const name = await watchForName(page, "/sign-in");
      await page.evaluate(() => Object.assign(window, { oldDocument: true }));
      // Whatever it is that asks for the new document.
      await page.route(/\/en\/sign-(in|out)$/, async (route) => {
        if (route.request().isNavigationRequest()) {
          await new Promise((resolve) => setTimeout(resolve, late));
        }
        await route.fallback();
      });
      await (await signOutItem(page)).click();
      await expect(page).toHaveURL("/en/sign-in");
      await page.waitForFunction(() => !("oldDocument" in window));
      await expect(signInHeading(page)).toBeVisible();
      expect(await sessionCookies(context)).toEqual({});
      expect(await textOf(page)).not.toContain("Nordmann");
      expect(name.seen()).toBe(false);

      await page.goBack();
      await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
      await expect(signInHeading(page)).toBeVisible();
      expect(name.seen()).toBe(false);
    });
  }

  test("leaves no session when the access cookie has expired, and renews none on the way", async ({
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
    // The proxy renews nothing on the way out, so no new pair can come back
    // with the answer that deletes the old one.
    expect(await inStub(request, account)).toEqual({ refreshes: 0 });
    expect(await sessionCookies(context)).toEqual({});
    await page.goto("/en");
    await expect(page).toHaveURL("/en/sign-in?next=%2Fen");
  });

  // Whoever has no session any more must get out all the same: to sign-in, not
  // to an error, and not back to this address after signing in.
  for (const [state, endSession] of [
    ["no session", (context: BrowserContext) => context.clearCookies()],
    [
      "a refresh token that is rejected",
      async (context: BrowserContext) => {
        await expireAccess(context);
        await spoil(context, refreshCookie);
      },
    ],
    [
      "two tokens that are rejected",
      async (context: BrowserContext) => {
        await spoil(context, accessCookie);
        await spoil(context, refreshCookie);
      },
    ],
  ] as const) {
    test(`ends on sign-in with ${state}`, async ({
      page,
      context,
      request,
    }) => {
      await signIn(page, await existingAccount(request));
      await expect(signedInAs(page)).toBeVisible();
      await endSession(context);
      const [answer] = await Promise.all([
        page.waitForResponse((one) => isSignOut(one.request())),
        signOutItem(page).then((item) => item.click()),
      ]);
      expect(answer.status()).toBe(303);
      await expect(page).toHaveURL("/en/sign-in");
      await expect(signInHeading(page)).toBeVisible();
      expect(await sessionCookies(context)).toEqual({});
    });
  }

  // A form on another site is sent without the cookies (`SameSite=Lax`), and so
  // gets no further than the gate. From another origin of this site, like
  // another port or another name under the domain, the cookies come along: there
  // the handler refuses.
  for (const [where, elsewhere, status] of [
    ["another site", "http://elsewhere.example", 303],
    ["another port of this host", `http://localhost:${port + 2}`, 403],
  ] as const) {
    test(`is not done for a form on ${where}`, async ({
      page,
      context,
      request,
      baseURL,
    }) => {
      await signIn(page, await existingAccount(request));
      await expect(signedInAs(page)).toBeVisible();
      const before = await sessionCookies(context);

      await page.route(`${elsewhere}/`, (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `<form method="post" action="${baseURL}/en/sign-out"><button>Win</button></form>`,
        }),
      );
      await page.goto(elsewhere);
      const [answer] = await Promise.all([
        page.waitForResponse((one) => isSignOut(one.request())),
        page.getByRole("button", { name: "Win" }).click(),
      ]);
      expect(await answer.request().headerValue("origin")).toBe(elsewhere);
      expect(answer.status()).toBe(status);
      expect(await answer.headerValues("set-cookie")).toEqual([]);
      expect(await sessionCookies(context)).toEqual(before);
      await page.goto("/en");
      await expect(signedInAs(page)).toBeVisible();
    });
  }

  test("is not done for a GET", async ({ page, context, request }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const before = await sessionCookies(context);
    for (const path of ["/en/sign-out", "/nb/sign-out"]) {
      const answer = await get(context.request, path);
      expect(answer.status()).toBe(405);
      expect(answer.headers().location).toBeUndefined();
    }
    expect(await sessionCookies(context)).toEqual(before);
    await page.reload();
    await expect(signedInAs(page)).toBeVisible();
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

  // One post or two: that is up to the browser, and to how close the clicks are.
  // The second deletes the same cookies again.
  test("ends the same when it is clicked twice", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const faults: string[] = [];
    page.on("pageerror", ({ message }) => faults.push(message));
    page.on("console", (message) => {
      if (message.type() === "error") faults.push(message.text());
    });
    await (await signOutItem(page)).dblclick();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    // Also not in a page that is hidden.
    const errorPages = await page
      .locator("h1", { hasText: "Something is wrong" })
      .count();
    expect({
      faults,
      errorPages,
      cookies: await sessionCookies(context),
    }).toEqual({ faults: [], errorPages: 0, cookies: {} });
  });

  test("ends on sign-in also when the page is left meanwhile", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const letGo = await holdSignOut(page);
    // While the browser waits for a document, Playwright neither clicks in the
    // page nor looks at it: it waits too. So the page does it all itself: signs
    // out from the user menu, picks Norsk there, and tells where it shows the name.
    let tell: (path: string) => void = () => {};
    const shown = new Promise<string>((resolve) => (tell = resolve));
    await page.exposeFunction("showsNameInNorwegian", tell);
    await page.evaluate(() => {
      const { showsNameInNorwegian } = window as unknown as {
        showsNameInNorwegian: (path: string) => void;
      };
      const userMenu = () =>
        [...document.querySelectorAll("button")].find((one) =>
          one.textContent.includes("Account"),
        );
      const line = (role: string, name: string) =>
        [
          ...document.querySelectorAll(
            `[role=menu][data-state=open] [role=${role}]`,
          ),
        ]
          .filter((item) => item instanceof HTMLElement)
          .find((item) => item.textContent === name);
      // One after the other: the menu closes when a line in it is chosen.
      const lines: [role: string, name: string][] = [
        ["menuitem", "Logout"],
        ["menuitemradio", "Norsk"],
      ];
      const look = () => {
        // `innerText` has what is shown, and nothing that is hidden.
        if (document.body.innerText.includes("Logget inn som Kari Nordmann")) {
          return showsNameInNorwegian(location.pathname);
        }
        const [next] = lines;
        if (next && !document.querySelector("[role=menu]")) {
          // The menu opens when the pointer goes down, not on a click.
          userMenu()!.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true }),
          );
        }
        const found = next && line(...next);
        if (found) {
          found.click();
          lines.shift();
        }
        requestAnimationFrame(look);
      };
      look();
    });
    expect(await shown).toBe("/nb");

    letGo();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual({});
    expect(await textOf(page)).not.toContain("Nordmann");
  });

  // The page stays then, and nothing in it says that the post was given up: the
  // line in the menu has to be as good as it was.
  test("can be asked for again in the same page when the browser gave the post up", async ({
    page,
    context,
    request,
  }) => {
    await signIn(page, await existingAccount(request));
    await expect(signedInAs(page)).toBeVisible();
    const before = await sessionCookies(context);
    const letGo = await holdSignOut(page);
    const givenUp = page.waitForEvent("requestfailed", isSignOut);
    // The page does it all itself: Playwright waits while a document is on its way.
    // The stop is what the browser's own button does. Were it ever too early,
    // there would be no post to give up, and the test would say so.
    await userMenuButton(page).evaluate((button) => {
      const look = () => {
        const logout = [
          ...document.querySelectorAll<HTMLElement>(
            "[role=menu][data-state=open] [role=menuitem]",
          ),
        ].find((item) => item.textContent === "Logout");
        if (logout) {
          logout.click();
          setTimeout(() => window.stop(), 300);
          return;
        }
        if (!document.querySelector("[role=menu]")) {
          // The menu opens when the pointer goes down, not on a click.
          button.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true }),
          );
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await givenUp;
    letGo();
    await expect(page).toHaveURL("/en");
    expect(await sessionCookies(context)).toEqual(before);

    await (await signOutItem(page)).click();
    await expect(page).toHaveURL("/en/sign-in");
    await expect(signInHeading(page)).toBeVisible();
    expect(await sessionCookies(context)).toEqual({});
  });

  // The browser shows a post that failed, as it does for any page. The session
  // is as it was, and back on the page the user can try again.
  for (const [fault, answer, shown] of [
    [
      "is lost on its way",
      (route: Route) => route.abort(),
      (page: Page) => page.waitForEvent("requestfailed", isSignOut),
    ],
    [
      "fails on the server",
      (route: Route) => route.fulfill({ status: 500, body: "Out of order" }),
      (page: Page) => page.waitForEvent("requestfinished", isSignOut),
    ],
  ] as const) {
    test(`keeps the session when the post ${fault}, and can be tried again`, async ({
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
      await Promise.all([
        shown(page),
        signOutItem(page).then((item) => item.click()),
      ]);
      expect(await sessionCookies(context)).toEqual(before);

      await page.unrouteAll();
      await page.goto("/en");
      await expect(signedInAs(page)).toBeVisible();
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
      test(`works${expired ? ", also when the access cookie has expired" : ""}`, async ({
        page,
        context,
        request,
      }) => {
        const account = await existingAccount(request);
        await signIn(page, account);
        if (expired) await expireAccess(context);
        await signOutButton(page).click();
        await expect(page).toHaveURL("/en/sign-in");
        // Nothing is renewed on the way out.
        expect(await inStub(request, account)).toEqual({ refreshes: 0 });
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
    test(`the user can still sign out${expired ? ", also when the access cookie has expired" : ""}`, async ({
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
