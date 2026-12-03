import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Nothing is asked of Google: jsdom does not load scripts.
const scripts = () =>
  document.querySelectorAll<HTMLScriptElement>('script[src*="recaptcha"]');

const execute = vi.fn(async () => "made-up-token");

function arrive() {
  window.grecaptcha = { ready: (callback) => callback(), execute };
  scripts()[0]!.onload!(new Event("load"));
}

let recaptcha: typeof import("./recaptcha");

beforeEach(async () => {
  vi.resetModules();
  execute.mockClear();
  recaptcha = await import("./recaptcha");
});

afterEach(() => {
  vi.useRealTimers();
  delete window.grecaptcha;
  for (const script of scripts()) script.remove();
});

it("loads the script once, for the site key", async () => {
  void recaptcha.loadRecaptcha("a key");
  const token = recaptcha.recaptchaToken("a key");
  expect([...scripts()].map(({ src }) => src)).toEqual([
    "https://www.google.com/recaptcha/api.js?render=a+key",
  ]);
  arrive();
  expect(await token).toBe("made-up-token");
  expect(execute).toHaveBeenCalledWith("a key", { action: "signup" });
});

it("gives no token when the script is blocked, and tries again", async () => {
  const blocked = recaptcha.recaptchaToken("key");
  scripts()[0]!.onerror!(new Event("error"));
  expect(await blocked).toBeUndefined();
  expect(scripts()).toHaveLength(0);

  const token = recaptcha.recaptchaToken("key");
  arrive();
  expect(await token).toBe("made-up-token");
});

it("gives no token when a blocker answers with an empty script", async () => {
  const token = recaptcha.recaptchaToken("key");
  scripts()[0]!.onload!(new Event("load"));
  expect(await token).toBeUndefined();
});

it("does not wait for the script for ever", async () => {
  vi.useFakeTimers();
  const token = recaptcha.recaptchaToken("key");
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await token).toBeUndefined();
});
