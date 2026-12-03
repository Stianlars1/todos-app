import { recaptchaAction } from "@/lib/auth-forms";

// Google's script, in the browser. Not `next/script`: that one never tries again
// after a failure, and a submit must be able to wait for the script.

type Grecaptcha = {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): PromiseLike<string>;
};

declare global {
  interface Window {
    grecaptcha?: Grecaptcha;
  }
}

const timeoutMs = 10_000;

let loading: Promise<Grecaptcha> | undefined;

/** Adds the script once. A failed load is forgotten, so the next call retries. */
export function loadRecaptcha(siteKey: string): Promise<Grecaptcha> {
  loading ??= new Promise<Grecaptcha>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      script.remove();
      loading = undefined;
      reject(new Error("The reCAPTCHA script did not load."));
    };
    script.src = `https://www.google.com/recaptcha/api.js?${new URLSearchParams({ render: siteKey })}`;
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      const { grecaptcha } = window;
      // A blocker can answer with an empty script.
      if (!grecaptcha) return fail();
      grecaptcha.ready(() => resolve(grecaptcha));
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * A token for one submit: it works once, and for two minutes. Undefined when
 * there is none to get (a blocker, no network); the server then says so.
 */
export async function recaptchaToken(
  siteKey: string,
): Promise<string | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      loadRecaptcha(siteKey).then((grecaptcha) =>
        grecaptcha.execute(siteKey, { action: recaptchaAction }),
      ),
      new Promise<undefined>((resolve) => {
        timer = setTimeout(resolve, timeoutMs, undefined);
      }),
    ]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
