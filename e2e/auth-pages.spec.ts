import { expect, test, type Page } from "@playwright/test";

const pages = [
  {
    path: "/en/sign-in",
    heading: "Sign in",
    link: "Create an account",
    other: { path: "/en/sign-up", heading: "Create your account" },
  },
  {
    path: "/en/sign-up",
    heading: "Create your account",
    link: "Sign in",
    other: { path: "/en/sign-in", heading: "Sign in" },
  },
  {
    path: "/nb/sign-in",
    heading: "Logg inn",
    link: "Opprett konto",
    other: { path: "/nb/sign-up", heading: "Opprett konto" },
  },
  {
    path: "/nb/sign-up",
    heading: "Opprett konto",
    link: "Logg inn",
    other: { path: "/nb/sign-in", heading: "Logg inn" },
  },
];

const desktop = { width: 1440, height: 900 };
const loopLength = 12_000;

const board = (page: Page) => page.locator('[data-slot="auth-board"]');

const animations = (page: Page) =>
  page.evaluate(() => document.getAnimations().length);

/**
 * Stops the board's loop at each moment and gives the outer edges, over all of
 * the moments, of everything solid on it (the shadows are left out).
 */
const edgesOverTheLoop = (page: Page) =>
  board(page).evaluate((element, length) => {
    const solid = [
      ...element.querySelectorAll(
        '[data-slot="auth-board-plate"], [data-slot="auth-board-edge"], [data-slot="auth-board-card"]',
      ),
    ];
    const loop = element.getAnimations({ subtree: true });
    const edges = { left: Infinity, bottom: -Infinity };
    for (let time = 0; time <= length; time += 100) {
      for (const animation of loop) {
        animation.pause();
        animation.currentTime = time;
      }
      for (const part of solid) {
        const rect = part.getBoundingClientRect();
        edges.left = Math.min(edges.left, rect.left);
        edges.bottom = Math.max(edges.bottom, rect.bottom);
      }
    }
    return {
      ...edges,
      parts: solid.length,
      animations: loop.length,
      half: element.getBoundingClientRect().left,
    };
  }, loopLength);

for (const { path, heading, link, other } of pages) {
  test.describe(path, () => {
    test("names itself and leads to the other page", async ({ page }) => {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: heading, exact: true }),
      ).toBeVisible();
      await expect(page).toHaveTitle(`${heading} | TaskBuddy`);

      await page.getByRole("link", { name: link, exact: true }).click();
      await expect(page).toHaveURL(other.path);
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: other.heading,
          exact: true,
        }),
      ).toBeVisible();
      await expect(page).toHaveTitle(`${other.heading} | TaskBuddy`);
    });

    test("gives no errors in the console", async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));

      await page.setViewportSize(desktop);
      await page.goto(path);
      // The menu opens only when the page has hydrated, which is when React
      // reports a difference from the server's HTML.
      const menu = page.getByRole("menu");
      await expect(async () => {
        if (!(await menu.isVisible())) {
          await page.locator("header").getByRole("button").first().click();
        }
        await expect(menu).toBeVisible({ timeout: 1000 });
      }).toPass();
      expect(errors).toEqual([]);
    });

    test("has no illustration on a phone", async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: heading, exact: true }),
      ).toBeVisible();
      await expect(board(page)).toBeHidden();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(375);
      // The logo draws itself once. After that nothing moves.
      await expect.poll(() => animations(page)).toBe(0);
    });
  });
}

test.describe("the board beside the form", () => {
  test.use({ viewport: desktop });

  test("is decoration only", async ({ page }) => {
    await page.goto("/en/sign-in");
    await expect(board(page)).toBeVisible();
    await expect(board(page)).toHaveAttribute("aria-hidden", "true");
    expect(
      await board(page).evaluate((element) => (element as HTMLElement).inert),
    ).toBe(true);
    await expect(
      board(page).locator("a, button, input, select, textarea, [tabindex]"),
    ).toHaveCount(0);
  });

  test("stands still with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en/sign-in");
    await expect(board(page)).toBeVisible();
    expect(await animations(page)).toBe(0);

    // The still is a finished picture: every card in view has a place of its
    // own on the board, and the finished task is among the completed ones.
    const places = await board(page).evaluate((element) =>
      [...element.querySelectorAll('[data-slot="auth-board-card"]')]
        .filter((card) => getComputedStyle(card).opacity !== "0")
        .map((card) => {
          const slot = card.parentElement as HTMLElement;
          const moved = new DOMMatrix(getComputedStyle(slot).transform);
          return {
            text: card.textContent,
            left: Math.round(slot.offsetLeft + moved.m41),
            top: Math.round(slot.offsetTop + moved.m42),
          };
        }),
    );
    const leftOf = (task: string) =>
      places.find(({ text }) => text.includes(task))?.left;
    expect(places.length).toBeGreaterThan(0);
    expect(new Set(places.map(({ left, top }) => `${left},${top}`)).size).toBe(
      places.length,
    );
    expect(leftOf("Fix the date bug")).toBeDefined();
    expect(leftOf("Fix the date bug")).toBe(leftOf("Send the invoice"));
  });

  test("runs its loop otherwise", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/en/sign-in");
    await expect(board(page)).toBeVisible();

    const loop = await board(page).evaluate((element) =>
      element.getAnimations({ subtree: true }).map((animation) => ({
        state: animation.playState,
        duration: animation.effect?.getTiming().duration,
        iterations: animation.effect?.getTiming().iterations,
      })),
    );
    expect(loop.length).toBeGreaterThan(0);
    for (const animation of loop) {
      expect(animation).toEqual({
        state: "running",
        duration: loopLength,
        iterations: Infinity,
      });
    }

    // Running is not enough: a card must be somewhere else a moment later.
    const cardsAt = (time: number) =>
      board(page).evaluate((element, at) => {
        for (const animation of element.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = at;
        }
        return [
          ...element.querySelectorAll('[data-slot="auth-board-card"]'),
        ].map((card) => Math.round(card.getBoundingClientRect().left));
      }, time);
    expect(await cardsAt(4000)).not.toEqual(await cardsAt(6000));
  });

  // Over the seam the board would melt into the form side: same colour. The
  // narrowest window with a board, a common laptop and the size in the design.
  for (const width of [768, 1280, 1440]) {
    test(`stays inside the blue half's left edge at ${width} px`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/en/sign-in");
      const edges = await edgesOverTheLoop(page);
      // The plate, its edge and eleven cards.
      expect(edges.parts).toBe(13);
      expect(edges.animations).toBeGreaterThan(0);
      expect(edges.half).toBe(width / 2);
      expect(edges.left - edges.half).toBeGreaterThanOrEqual(16);
    });
  }

  test("stays clear of the reCAPTCHA badge on the sign-up page", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/en/sign-up");
    const edges = await edgesOverTheLoop(page);
    expect(edges.parts).toBe(13);
    expect(edges.animations).toBeGreaterThan(0);
    // The badge is 60 px high, 14 px above the window's lower edge.
    const badgeTop = desktop.height - 14 - 60;
    expect(badgeTop - edges.bottom).toBeGreaterThanOrEqual(12);
  });
});
