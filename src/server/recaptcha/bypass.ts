import "server-only";

import { apiBaseUrl } from "../api/client";

const loopbackHosts = ["localhost", "127.0.0.1", "[::1]"];

let reported = false;

function usesLocalApi(): boolean {
  try {
    return loopbackHosts.includes(apiBaseUrl().hostname);
  } catch {
    // No usable address.
    return false;
  }
}

/**
 * Whether the reCAPTCHA check is left out, which is for browser tests only: a
 * test cannot pass a check for robots. It takes more than the flag, so that a
 * flag set by mistake does not open sign-up on a real deployment: not on
 * Vercel, and only with an API on this machine.
 */
export function bypassesRecaptcha(): boolean {
  if (process.env.E2E_RECAPTCHA_BYPASS !== "1") return false;
  if (process.env.VERCEL === undefined && usesLocalApi()) return true;
  if (!reported) {
    reported = true;
    console.error(
      "E2E_RECAPTCHA_BYPASS is set but ignored: it only works with a local API and never on Vercel.",
    );
  }
  return false;
}
