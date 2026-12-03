import {
  type APIRequestContext,
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/test";

import {
  existingAccount,
  newAccount,
  signIn,
  type TestAccount,
} from "./support/account";

// By role: the page that was left is still in the document, but hidden.
const field = (page: Page, name: string) =>
  page.getByRole("textbox", { name, exact: true });
const alert = (page: Page) => page.getByRole("main").getByRole("alert");
const submit = (page: Page, name: "Sign in" | "Create account") =>
  page.getByRole("button", { name, exact: true });

async function fillSignIn(
  page: Page,
  { email, password }: Pick<TestAccount, "email" | "password">,
) {
  await field(page, "E-mail").fill(email);
  await field(page, "Password").fill(password);
}

async function fillSignUp(page: Page, account: TestAccount) {
  await field(page, "First name").fill(account.firstName);
  await field(page, "Last name").fill(account.lastName);
  await fillSignIn(page, account);
}

async function expectSession(page: Page) {
  const cookies = (await page.context().cookies()).filter(({ name }) =>
    name.includes("tb_"),
  );
  expect(cookies.map(({ name }) => name).sort()).toEqual([
    "__Host-tb_access",
    "__Host-tb_refresh",
  ]);
  for (const cookie of cookies) {
    expect(cookie).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      path: "/",
    });
  }
}

async function expectNoSession(page: Page) {
  const names = (await page.context().cookies()).map(({ name }) => name);
  expect(names.filter((name) => name.includes("tb_"))).toEqual([]);
}

/** The text that belongs to a field, as a screen reader finds it. */
const expectFieldError = async (input: Locator, message: string) => {
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveAccessibleDescription(message);
};

const ourFault = "Something is wrong on our side.";

const linkTo = (page: Page, name: "Create an account" | "Sign in") =>
  page.getByRole("main").getByRole("link", { name, exact: true });

/** Marks the document, to see later whether the browser has loaded another. */
const markDocument = (page: Page) =>
  page.evaluate(() => void Object.assign(window, { sameDocument: true }));
const isMarked = (page: Page) =>
  page.evaluate(() => "sameDocument" in window).catch(() => undefined);

async function switchToNorwegian(page: Page) {
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitemradio", { name: "Norsk" }).click();
}

/** What the browser did with the form that was sent. */
const postThatFails = (page: Page) =>
  page.waitForEvent("requestfailed", (sent) => sent.method() === "POST");

test.describe("signing in", () => {
  test("lands on the first page with a session", async ({ page, request }) => {
    await signIn(page, await existingAccount(request));
    await expectSession(page);
  });

  test("works in Norwegian, and with the keyboard alone", async ({
    page,
    request,
  }) => {
    const { email, password } = await existingAccount(request);
    await page.goto("/nb/sign-in");
    await field(page, "E-post").focus();
    await page.keyboard.type(email);
    await page.keyboard.press("Tab");
    await expect(field(page, "Passord")).toBeFocused();
    await page.keyboard.type(password);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Logg inn" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/nb");
    await expectSession(page);
  });

  test("with a wrong password says so and keeps what was typed", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request);
    await page.goto("/en/sign-in");
    await fillSignIn(page, { ...account, password: "wrong" });
    await submit(page, "Sign in").click();

    await expect(alert(page)).toHaveText(
      "Wrong e-mail or password.Check both and try again.",
    );
    await expect(alert(page)).toBeFocused();
    await expect(field(page, "E-mail")).toHaveValue(account.email);
    await expect(field(page, "Password")).toHaveValue("wrong");
    await expect(page).toHaveURL("/en/sign-in");
    await expectNoSession(page);

    // And the form still works.
    await field(page, "Password").fill(account.password);
    await submit(page, "Sign in").click();
    await expect(page).toHaveURL("/en");
    await expectSession(page);
  });

  test("points at the fields that are wrong", async ({ page }) => {
    const posts: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST") posts.push(request.url());
    });
    await page.goto("/en/sign-in");
    await field(page, "E-mail").fill("ola.nordmann@");
    await submit(page, "Sign in").click();

    await expectFieldError(
      field(page, "E-mail"),
      "Enter a valid e-mail address, like name@example.com.",
    );
    await expectFieldError(field(page, "Password"), "Enter your password.");
    await expect(field(page, "E-mail")).toBeFocused();
    await expect(field(page, "E-mail")).toHaveValue("ola.nordmann@");
    expect(posts).toEqual([]);

    // The message goes as soon as the field is right.
    await field(page, "E-mail").fill("ola.nordmann@example.test");
    await expect(field(page, "E-mail")).toHaveAttribute(
      "aria-invalid",
      "false",
    );
  });

  test("shows that it is working, and sends the form once", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request, newAccount("slow"));
    let posts = 0;
    page.on("request", (sent) => {
      if (sent.method() === "POST") posts += 1;
    });
    await page.goto("/en/sign-in");
    await fillSignIn(page, account);
    await field(page, "Password").press("Enter");
    const button = page.getByRole("button", { name: "Signing in…" });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await field(page, "Password").press("Enter");
    // Forced: Playwright itself does not click what is `aria-disabled`.
    await button.click({ force: true });
    await expect(page).toHaveURL("/en");
    expect(posts).toBe(1);
  });
});

// Next drops the redirect of an action when a navigation comes in between, so
// these see whether the form itself goes on.
test.describe("leaving sign-in while it waits for the answer", () => {
  const target = "/en?from=mail";
  const start = `/en/sign-in?next=${encodeURIComponent(target)}`;

  test("by the link to sign-up still ends where it should", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request, newAccount("slow"));
    await page.goto(start);
    await markDocument(page);
    await fillSignIn(page, account);
    await submit(page, "Sign in").click();
    await linkTo(page, "Create an account").click();
    await page.waitForURL("/en/sign-up?**");
    // The answer is still on its way: the click did not have to wait for it.
    await expectNoSession(page);
    await expect(page).toHaveURL(target);
    await expectSession(page);
    expect(await isMarked(page)).toBe(false);
  });

  test("by Back, inside the app, still ends where it should", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request, newAccount("slow"));
    await page.goto("/nb");
    // No page has such a link yet.
    await page.evaluate((href) => {
      const { next } = window as unknown as {
        next: { router: { push(href: string): void } };
      };
      next.router.push(href);
    }, start);
    await page.waitForURL(start);
    await fillSignIn(page, account);
    await submit(page, "Sign in").click();
    await expect(
      page.getByRole("button", { name: "Signing in…" }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/nb");
    await expectNoSession(page);
    await expect(page).toHaveURL(target);
    await expectSession(page);
  });

  test("by Back to another document gives no session", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request, newAccount("slow"));
    await page.goto("/nb");
    await page.goto(start);
    await fillSignIn(page, account);
    const dropped = postThatFails(page);
    await submit(page, "Sign in").click();
    await expect(
      page.getByRole("button", { name: "Signing in…" }),
    ).toBeVisible();
    await page.goBack();
    await dropped;
    await expect(page).toHaveURL("/nb");
    await expectNoSession(page);
  });
});

test("Back after signing in does not lead to the form again", async ({
  page,
  request,
}) => {
  const account = await existingAccount(request);
  // A page that is the same with and without a session.
  await page.goto("/robots.txt");
  await page.goto("/en/sign-in");
  await fillSignIn(page, account);
  await submit(page, "Sign in").click();
  await expect(page).toHaveURL("/en");
  await page.goBack();
  await expect(page).toHaveURL("/robots.txt");
});

// Google's script is on this page, and lives as long as the document.
test.describe("leaving sign-up loads a new document", () => {
  const query = `?next=${encodeURIComponent("/nb?from=mail")}`;

  test("by the link to sign-in", async ({ page }) => {
    await page.goto(`/en/sign-up${query}`);
    await markDocument(page);
    await linkTo(page, "Sign in").click();
    await expect(page).toHaveURL(`/en/sign-in${query}`);
    await expect(submit(page, "Sign in")).toBeVisible();
    expect(await isMarked(page)).toBe(false);
  });

  test("by Back, also when sign-up was not a new one", async ({ page }) => {
    await page.goto(`/en/sign-in${query}`);
    await markDocument(page);
    await linkTo(page, "Create an account").click();
    await expect(page).toHaveURL(`/en/sign-up${query}`);
    await expect(submit(page, "Create account")).toBeVisible();
    expect(await isMarked(page)).toBe(true);

    // What the old document is like from the moment the new one is asked for.
    await page.evaluate(() =>
      window.addEventListener("beforeunload", () =>
        sessionStorage.setItem("locked", String(document.body.inert)),
      ),
    );
    await page.goBack();
    await expect(page).toHaveURL(`/en/sign-in${query}`);
    await expect.poll(() => isMarked(page)).toBe(false);
    await field(page, "Password").fill("typed");
    expect(await page.evaluate(() => sessionStorage.getItem("locked"))).toBe(
      "true",
    );
  });

  // The other document is asked for and then dropped. Nobody may be left with a
  // page that takes no input.
  for (const how of ["Forward", "the stop button"]) {
    test(`by Back, which ${how} stops halfway`, async ({ page }) => {
      await page.goto("/en/sign-in");
      await linkTo(page, "Create an account").click();
      await expect(submit(page, "Create account")).toBeVisible();
      await markDocument(page);

      const asked = page.waitForRequest((request) =>
        request.isNavigationRequest(),
      );
      // Never answered, so the old document is all there is.
      await page.route("**/en/sign-in", (route) =>
        route.request().isNavigationRequest() ? undefined : route.continue(),
      );
      // Planned in the page: from here it cannot be reached while it is waiting.
      await page.evaluate((forward) => {
        window.addEventListener("beforeunload", () =>
          setTimeout(() => {
            sessionStorage.setItem("locked", String(document.body.inert));
            if (forward) history.forward();
            else window.stop();
          }, 300),
        );
        setTimeout(() => history.back());
      }, how === "Forward");
      await asked;

      await expect(page).toHaveURL(
        how === "Forward" ? "/en/sign-up" : "/en/sign-in",
      );
      await expect
        .poll(() => page.evaluate(() => document.body.inert))
        .toBe(false);
      await field(page, "E-mail").fill("kari@example.test");
      expect(await isMarked(page)).toBe(true);
      expect(await page.evaluate(() => sessionStorage.getItem("locked"))).toBe(
        "true",
      );
    });
  }

  test("after a success", async ({ page }) => {
    await page.goto(`/en/sign-up${query}`);
    await markDocument(page);
    await fillSignUp(page, newAccount());
    await submit(page, "Create account").click();
    await expect(page).toHaveURL("/nb?from=mail");
    expect(await isMarked(page)).toBe(false);
  });

  // The answer goes with the document, so nobody is half signed in.
  for (const way of ["the link to sign-in", "Back"]) {
    test(`by ${way} while it waits for the answer, with no session`, async ({
      page,
    }) => {
      await page.goto("/en/sign-in");
      await linkTo(page, "Create an account").click();
      await expect(page).toHaveURL("/en/sign-up");
      await fillSignUp(page, newAccount("slow"));
      const dropped = postThatFails(page);
      await submit(page, "Create account").click();
      await expect(
        page.getByRole("button", { name: "Creating account…" }),
      ).toBeVisible();
      if (way === "Back") await page.goBack();
      else await linkTo(page, "Sign in").click();
      await dropped;
      await expect(page).toHaveURL("/en/sign-in");
      await expect(submit(page, "Sign in")).toBeVisible();
      await expectNoSession(page);
    });
  }
});

test.describe("signing up", () => {
  test("lands on the first page with a session, and the account works", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));
    const account = newAccount();
    await page.goto("/en/sign-up");
    await fillSignUp(page, account);
    await submit(page, "Create account").click();
    await expect(page).toHaveURL("/en");
    await expectSession(page);

    // With the bypass nothing is loaded from Google.
    const { host } = new URL(page.url());
    expect(requests.filter((url) => new URL(url).host !== host)).toEqual([]);

    await page.context().clearCookies();
    await signIn(page, account);
    await expectSession(page);
  });

  test("with an e-mail that is taken suggests signing in", async ({
    page,
    request,
  }) => {
    const account = await existingAccount(request);
    await page.goto("/en/sign-up");
    await fillSignUp(page, account);
    await submit(page, "Create account").click();

    await expect(alert(page)).toHaveText(
      "We couldn't create your account.Check the fields and try again. If you already have an account, sign in instead.",
    );
    await expect(alert(page)).toBeFocused();
    for (const [name, value] of [
      ["First name", account.firstName],
      ["Last name", account.lastName],
      ["E-mail", account.email],
      ["Password", account.password],
    ] as const) {
      await expect(field(page, name)).toHaveValue(value);
    }
    await expectNoSession(page);
  });

  test("points at the fields that are wrong", async ({ page }) => {
    await page.goto("/en/sign-up");
    await expect(field(page, "Password")).toHaveAccessibleDescription(
      "At least 8 characters, with a letter and a number.",
    );
    await field(page, "First name").fill("Ola");
    await field(page, "E-mail").fill("ola@example.test");
    await field(page, "Password").fill("abc");
    await submit(page, "Create account").click();

    await expectFieldError(field(page, "Last name"), "Enter your last name.");
    await expectFieldError(
      field(page, "Password"),
      "Too short. Use at least 8 characters, with a letter and a number.",
    );
    await expect(field(page, "First name")).toHaveAttribute(
      "aria-invalid",
      "false",
    );
    await expect(field(page, "Last name")).toBeFocused();
  });

  for (const [path, label, button, message] of [
    [
      "/en/sign-up",
      "First name",
      "Create account",
      "Leave out the characters < and >.",
    ],
    ["/nb/sign-up", "Fornavn", "Opprett konto", "Fjern tegnene < og >."],
  ] as const) {
    test(`does not take < or > in a name on ${path}`, async ({ page }) => {
      await page.goto(path);
      await field(page, label).fill("<b>Ola</b>");
      await page.getByRole("button", { name: button, exact: true }).click();
      await expectFieldError(field(page, label), message);
    });
  }
});

const forms = [
  {
    path: "/en/sign-in",
    other: { link: "Create an account", path: "/en/sign-up" },
    fill: fillSignIn,
    button: "Sign in",
  },
  {
    path: "/en/sign-up",
    other: { link: "Sign in", path: "/en/sign-in" },
    fill: fillSignUp,
    button: "Create account",
  },
] as const;

for (const { path, other, fill, button } of forms) {
  /** An account that this form succeeds with. */
  const usable = (request: APIRequestContext) =>
    path === "/en/sign-in" ? existingAccount(request) : newAccount();

  test.describe(`the form on ${path}`, () => {
    for (const problem of ["unreachable", "broken"]) {
      test(`says it is our fault when the API is ${problem}`, async ({
        page,
      }) => {
        const account = newAccount(problem);
        await page.goto(path);
        await fill(page, account);
        await submit(page, button).click();
        await expect(alert(page)).toHaveText(
          `${ourFault}It is not because of what you typed. Try again later.`,
        );
        await expect(field(page, "E-mail")).toHaveValue(account.email);
        await expect(field(page, "Password")).toHaveValue(account.password);
      });
    }

    test("keeps what was typed when the app's server does not answer", async ({
      page,
    }) => {
      const account = newAccount();
      await page.goto(path);
      await fill(page, account);
      await page.route(`**${path}`, (route) =>
        route.request().method() === "POST" ? route.abort() : route.continue(),
      );
      await submit(page, button).click();
      await expect(alert(page)).toContainText(ourFault);
      await expect(field(page, "E-mail")).toHaveValue(account.email);
    });

    test("ends where it should when the language is switched meanwhile", async ({
      page,
      request,
    }) => {
      const target = "/nb?from=mail";
      const account =
        path === "/en/sign-in"
          ? await existingAccount(request, newAccount("slow"))
          : newAccount("slow");
      await page.goto(`${path}?next=${encodeURIComponent(target)}`);
      await markDocument(page);
      await fill(page, account);
      await submit(page, button).click();
      await switchToNorwegian(page);
      await page.waitForURL(`${path.replace("/en", "/nb")}?**`);
      // The answer is still on its way: the switch did not have to wait for it.
      await expectNoSession(page);
      await expect(page).toHaveURL(target);
      await expectSession(page);
      expect(await isMarked(page)).toBe(false);
    });

    test("leaves the focus with someone who is typing", async ({
      page,
      request,
    }) => {
      const account = await existingAccount(request, newAccount("slow"));
      await page.goto(path);
      await fill(page, { ...account, password: "wrong-password-1" });
      const password = field(page, "Password");
      await password.press("Enter");
      await expect(submit(page, button)).toHaveCount(0);
      await page.keyboard.type("23");
      await expect(alert(page)).toBeVisible();
      await expect(password).toBeFocused();
      await page.keyboard.type("45");
      await expect(password).toHaveValue("wrong-password-12345");

      // It is the typing that counts, and not being in a field.
      await password.press("Enter");
      await expect(submit(page, button)).toHaveCount(0);
      await expect(alert(page)).toBeFocused();
    });

    test("leaves the focus with someone who types before the answer has its scripts", async ({
      page,
    }) => {
      let blocked = true;
      let letThrough = () => {};
      const typed = new Promise<void>((resolve) => (letThrough = resolve));
      await page.route("**/_next/static/**/*.js", async (route) => {
        if (blocked) return route.abort();
        await typed;
        await route.continue();
      });
      await page.goto(path);
      await fill(page, newAccount("broken"));
      blocked = false;
      await submit(page, button).click({ noWaitAfter: true });
      await expect(alert(page)).toContainText(ourFault);
      const password = field(page, "Password");
      await password.focus();
      await page.keyboard.type("abc");
      letThrough();
      // Hydrated: React has put its own keys on the element.
      await expect
        .poll(() =>
          password.evaluate((input) =>
            Object.keys(input).some((key) => key.startsWith("__reactProps")),
          ),
        )
        .toBe(true);
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => setTimeout(resolve)),
          ),
      );
      await expect(password).toBeFocused();
      await page.keyboard.type("def");
      await expect(password).toHaveValue("abcdef");
    });

    test("asks for a reload when the app is newer than the page", async ({
      page,
    }) => {
      const account = newAccount();
      await page.goto(path);
      await fill(page, account);
      // An action that this build does not have.
      await page.route(`**${path}`, (route) => {
        const headers = route.request().headers();
        const id = headers["next-action"];
        return route.continue(
          id
            ? {
                headers: {
                  ...headers,
                  "next-action": `${id.slice(0, -8)}00000000`,
                },
              }
            : {},
        );
      });
      await submit(page, button).click();
      await expect(alert(page)).toHaveText(
        "TaskBuddy has been updated.Reload the page and try again.",
      );
      await expect(field(page, "E-mail")).toHaveValue(account.email);
    });

    test("shows the API's own words when it has any", async ({ page }) => {
      await page.goto(path);
      await fill(page, newAccount("explained"));
      await submit(page, button).click();
      await expect(alert(page)).toContainText("This address is blocked.");
    });

    test("goes to `next`, also by way of the other page", async ({
      page,
      request,
    }) => {
      const query = `?next=${encodeURIComponent("/nb?from=mail")}`;
      await page.goto(other.path + query);
      await page
        .getByRole("main")
        .getByRole("link", {
          name: path === "/en/sign-in" ? "Sign in" : "Create an account",
          exact: true,
        })
        .click();
      await expect(page).toHaveURL(path + query);
      await fill(page, await usable(request));
      await submit(page, button).click();
      await expect(page).toHaveURL("/nb?from=mail");
      await expectSession(page);
    });

    for (const evil of [
      "https://evil.example/",
      "//evil.example",
      "/\\evil.example",
    ]) {
      test(`ignores next=${evil}`, async ({ page, request }) => {
        await page.goto(`${path}?next=${encodeURIComponent(evil)}`);
        await fill(page, await usable(request));
        await submit(page, button).click();
        await expect(page).toHaveURL("/en");
      });
    }

    test("forgets the password and the alert when the page is left", async ({
      page,
      request,
    }) => {
      const account = await existingAccount(request);
      await page.goto(path);
      await fill(page, { ...account, password: "wrong-password-1" });
      await submit(page, button).click();
      await expect(alert(page)).toBeVisible();

      await page
        .getByRole("main")
        .getByRole("link", { name: other.link, exact: true })
        .click();
      await expect(page).toHaveURL(other.path);
      const typed = () =>
        page
          .locator("input")
          .evaluateAll((inputs) =>
            inputs.map((input) => (input as HTMLInputElement).value),
          );
      await expect.poll(typed).not.toContain("wrong-password-1");

      await page.goBack();
      await expect(page).toHaveURL(path);
      await expect(submit(page, button)).toBeVisible();
      await expect(alert(page)).toHaveCount(0);
      // The form is not only clean, it works.
      await fill(page, await usable(request));
      await submit(page, button).click();
      await expect(page).toHaveURL("/en");
    });

    test("keeps what is typed before the page has its scripts", async ({
      page,
      request,
    }) => {
      let letThrough = () => {};
      const typed = new Promise<void>((resolve) => (letThrough = resolve));
      await page.route("**/_next/static/**/*.js", async (route) => {
        await typed;
        await route.continue();
      });
      await page.goto(path, { waitUntil: "commit" });
      const account = await usable(request);
      await fill(page, account);
      letThrough();
      await page.waitForLoadState("load");
      await submit(page, button).click();
      await expect(page).toHaveURL("/en");
    });

    test("goes on from a form that was posted before the page had its scripts", async ({
      page,
      request,
    }) => {
      let blocked = true;
      await page.route("**/_next/static/**/*.js", (route) =>
        blocked ? route.abort() : route.continue(),
      );
      const account = newAccount("broken");
      await page.goto(path);
      await fill(page, account);
      // The answer is a new page, and that one gets its scripts.
      blocked = false;
      await submit(page, button).click();
      await expect(alert(page)).toContainText(ourFault);
      // Focused by a script, so the page is hydrated.
      await expect(alert(page)).toBeFocused();
      await expect(field(page, "E-mail")).toHaveValue(account.email);

      await fill(page, await usable(request));
      await submit(page, button).click();
      await expect(page).toHaveURL("/en");
    });
  });

  test.describe(`the form on ${path} without JavaScript`, () => {
    test.use({ javaScriptEnabled: false });

    test("posts, and never puts the password in an address", async ({
      page,
      request,
    }) => {
      const addresses: string[] = [];
      page.on("request", (sent) => addresses.push(sent.url()));

      const bad = newAccount("unreachable");
      await page.goto(path);
      await expect(page.locator("form")).toHaveAttribute("method", /^post$/i);
      await fill(page, bad);
      await submit(page, button).click();
      await expect(alert(page)).toContainText(ourFault);
      // The page is a new one. It has everything again but the password.
      await expect(field(page, "E-mail")).toHaveValue(bad.email);
      await expect(field(page, "Password")).toHaveValue("");
      expect(await page.content()).not.toContain(bad.password);

      await fill(page, { ...bad, email: "ola@" });
      await submit(page, button).click();
      await expectFieldError(
        field(page, "E-mail"),
        "Enter a valid e-mail address, like name@example.com.",
      );

      const good = await usable(request);
      await fill(page, good);
      await submit(page, button).click();
      await expect(page).toHaveURL("/en");
      await expectSession(page);

      for (const address of addresses) {
        expect(address).not.toContain(bad.password);
        expect(address).not.toContain(good.password);
      }
    });
  });
}
