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
