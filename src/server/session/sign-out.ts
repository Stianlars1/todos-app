import "server-only";

import { hasLocale } from "next-intl";
import { NextResponse } from "next/server";

import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

import { clearSessionCookies } from "./cookies";
import { signInPath } from "./paths";

// Signing out is a POST that the browser sends by itself, from a form, and not a
// server action. An action that changes cookies makes Next render the page again
// in its answer. That render finds no session and goes to sign-in inside the old
// document, where the user's data stays, hidden, until a new document arrives:
// a race. The answer to a form the browser sent is a new document, always.

/**
 * Whether the browser sent the request from a page of this app. Without this,
 * a form on any other site could sign a visitor out. A route handler gets none
 * of the checks Next makes for a server action, so this is that check
 * (`action-handler.js`: the host of `Origin` against `x-forwarded-host`, or
 * `Host`), and stricter: what the browser says about itself in `Sec-Fetch-Site`
 * counts too, and a request that says nothing at all is refused.
 */
function isFromThisApp(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;

  const origin = headers.get("origin");
  // "null" is what a browser sends when it will not say, as with the referrer
  // policy `no-referrer`. A page in a sandboxed frame gets it too.
  if (origin === null || origin === "null") return site === "same-origin";

  const [forwardedHost = ""] = (headers.get("x-forwarded-host") ?? "").split(
    ",",
    1,
  );
  const host = forwardedHost.trim() || headers.get("host");
  return URL.canParse(origin) && new URL(origin).host === host;
}

const answer = (status: number, text: string | null, location?: string) =>
  new NextResponse(text, {
    status,
    headers: { "cache-control": "no-store", ...(location && { location }) },
  });

/**
 * Ends the session in this browser: deletes both cookies and sends the browser
 * to sign-in in the language of the path. It does not look at the session
 * first: whoever asks only loses their own cookies, and the gate does no session
 * work for this address (gate.ts), so no refreshed pair can come with the answer.
 *
 * `locale` is the first part of the path, as the visitor wrote it. The address
 * to go to is made from a locale the app has, and from nothing else: the request
 * is not even handed in, only its headers.
 */
export function signOut(headers: Headers, locale: string): NextResponse {
  if (!hasLocale(routing.locales, locale)) return answer(404, "Not found");
  if (!isFromThisApp(headers)) return answer(403, "Forbidden");

  // 303: the browser asks for sign-in with GET.
  const response = answer(303, null, getPathname({ href: signInPath, locale }));
  clearSessionCookies(response.cookies);
  return response;
}
