import "server-only";

import { headers } from "next/headers";

import { recaptchaAction } from "@/lib/auth-forms";

import { bypassesRecaptcha } from "./bypass";

// The only place that calls Google, and the only one that reads the secret.

const verifyUrl = "https://www.google.com/recaptcha/api/siteverify";
const timeoutMs = 5_000;
const minScore = 0.5;

/**
 * - `passed`: go on.
 * - `refused`: no token, or one Google does not think a person sent.
 * - `unavailable`: the check could not be made. Nobody gets in on that.
 */
export type RecaptchaResult = "passed" | "refused" | "unavailable";

function unavailable(reason: string): RecaptchaResult {
  console.error(`The reCAPTCHA check could not be made: ${reason}`);
  return "unavailable";
}

/** The public key. The build puts it in here, as it does in the sign-up page. */
export function recaptchaSiteKey(): string | undefined {
  return process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || undefined;
}

let reportedSiteKey = false;

/** A page without a key has no token to send, which is not the visitor's fault. */
function withoutToken(): RecaptchaResult {
  if (recaptchaSiteKey()) return "refused";
  if (reportedSiteKey) return "unavailable";
  reportedSiteKey = true;
  return unavailable("the build had no NEXT_PUBLIC_RECAPTCHA_SITE_KEY");
}

/**
 * The host name that the request came to, found the way Next does it when it
 * compares hosts for a server action (parseHostHeader in its action handler).
 */
async function requestHostname(): Promise<string | undefined> {
  const sent = await headers();
  const forwarded = sent.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || sent.get("host");
  return host?.replace(/:\d+$/, "").toLowerCase() || undefined;
}

/** Checks the token that the sign-up form got from Google in the browser. */
export async function verifyRecaptcha(
  token: FormDataEntryValue | null,
): Promise<RecaptchaResult> {
  if (bypassesRecaptcha()) return "passed";

  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret) return unavailable("RECAPTCHA_SECRET_KEY is not set");
  if (typeof token !== "string" || !token) return withoutToken();

  let answer: unknown;
  try {
    const response = await fetch(verifyUrl, {
      method: "POST",
      // A form body: in the address, the secret would end up in logs.
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) return unavailable(`HTTP ${response.status}`);
    answer = await response.json();
  } catch {
    return unavailable("no usable answer from Google");
  }
  if (typeof answer !== "object" || answer === null) {
    return unavailable("no usable answer from Google");
  }

  const {
    success,
    score,
    action,
    hostname,
    "error-codes": errors,
  } = answer as Record<string, unknown>;
  if (success !== true) {
    // A wrong secret is our mistake and not the visitor's.
    const secretIsWrong =
      Array.isArray(errors) &&
      errors.some((error) => String(error).endsWith("-input-secret"));
    return secretIsWrong
      ? unavailable("Google does not accept RECAPTCHA_SECRET_KEY")
      : "refused";
  }
  // The score is missing when the key is of another kind than v3.
  if (
    typeof score !== "number" ||
    score < minScore ||
    action !== recaptchaAction
  ) {
    return "refused";
  }
  // The site key is public: a token can be made on any site that uses it.
  return typeof hostname === "string" &&
    hostname.toLowerCase() === (await requestHostname())
    ? "passed"
    : "refused";
}
