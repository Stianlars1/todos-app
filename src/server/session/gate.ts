import "server-only";

import { type NextRequest, NextResponse } from "next/server";

import type { SessionTokens } from "../api/auth";
import { isApiError } from "../api/errors";
import { getBasicUser } from "../api/user";
import {
  clearSessionCookies,
  forwardNoSession,
  forwardSession,
  readSession,
  type SessionCookies,
  writeSessionCookies,
} from "./cookies";
import { placeOf, signInPath } from "./paths";
import { refreshOnce } from "./refresh";
import { safeNext } from "./safe-next";

// Who may see what, decided before anything is rendered. Only the proxy can do
// this: a Server Component cannot set cookies, so it cannot refresh a session.
//
// This is the first check, not the only one. An access cookie is taken at its
// word on a protected page: the API decides when the page asks it for data.

/** What happens to the session cookies, in the browser and for the render. */
type CookieChange =
  | { kind: "keep" }
  | { kind: "write"; tokens: SessionTokens }
  | { kind: "clear" };

type Decision = {
  /** A path in this app; without one the request goes on. */
  redirectTo?: string;
  cookies: CookieChange;
};

const keep: CookieChange = { kind: "keep" };
const clear: CookieChange = { kind: "clear" };

async function checkAccessToken(
  accessToken: string,
): Promise<"valid" | "rejected" | "unknown"> {
  try {
    await getBasicUser(accessToken);
    return "valid";
  } catch (error) {
    if (!isApiError(error)) throw error;
    return error.kind === "unauthorized" ? "rejected" : "unknown";
  }
}

/**
 * Whether someone who opens an auth page is signed in. The cookie alone is not
 * enough here: a page that had its token rejected sends the user to sign-in,
 * and sending them back on the strength of that same token would be a loop.
 */
async function checkSession({
  accessToken,
  refreshToken,
}: SessionCookies): Promise<{ signedIn: boolean; cookies: CookieChange }> {
  if (accessToken) {
    const check = await checkAccessToken(accessToken);
    if (check !== "rejected") {
      return { signedIn: check === "valid", cookies: keep };
    }
    if (!refreshToken) return { signedIn: false, cookies: clear };
  }
  if (!refreshToken) return { signedIn: false, cookies: keep };

  const result = await refreshOnce(refreshToken);
  if (result.status === "rejected") return { signedIn: false, cookies: clear };
  if (result.status === "unavailable") {
    return { signedIn: false, cookies: keep };
  }

  const cookies: CookieChange = { kind: "write", tokens: result.tokens };
  if (!accessToken) return { signedIn: true, cookies };
  // The API rejected this user's last token and still gave a new one. Should it
  // reject the new one as well, then the session is of no use.
  const check = await checkAccessToken(result.tokens.accessToken);
  return check === "rejected"
    ? { signedIn: false, cookies: clear }
    : { signedIn: check === "valid", cookies };
}

async function decide(request: NextRequest): Promise<Decision> {
  const { pathname, search, searchParams } = request.nextUrl;
  const place = placeOf(pathname);
  // next-intl adds the locale with a redirect; the next request is gated.
  if (place.kind === "unlocalized") return { cookies: keep };

  const session = readSession(request.cookies);
  // Anything else is a server action, which answers for itself.
  const isVisit = request.method === "GET" || request.method === "HEAD";

  if (place.kind === "auth" && isVisit) {
    const { signedIn, cookies } = await checkSession(session);
    if (!signedIn) return { cookies };
    const next = searchParams.getAll("next");
    const target = safeNext(next.length === 1 ? next[0] : next);
    return { redirectTo: target ?? `/${place.locale}`, cookies };
  }

  if (session.accessToken) return { cookies: keep };

  if (session.refreshToken) {
    const result = await refreshOnce(session.refreshToken);
    if (result.status === "refreshed") {
      return { cookies: { kind: "write", tokens: result.tokens } };
    }
    // The session may be fine. The page is let through and shows the error.
    if (result.status === "unavailable") return { cookies: keep };
    // Rejected: the cookies stay all the same. Another server instance may have
    // used the token a moment ago, and its new cookies may be on their way. The
    // auth page, where the user goes now, looks again and deletes if need be.
  }

  if (!isVisit) return { cookies: keep };
  const next = safeNext(`${pathname}${search}`);
  const query = next ? `?${new URLSearchParams({ next })}` : "";
  return {
    redirectTo: `/${place.locale}${signInPath}${query}`,
    cookies: keep,
  };
}

/**
 * The proxy: session first, then next-intl. `handleI18n` is the handler from
 * `createMiddleware(routing)`.
 */
export function withSession(
  handleI18n: (request: NextRequest) => NextResponse,
): (request: NextRequest) => Promise<NextResponse> {
  return async (request) => {
    const { redirectTo, cookies } = await decide(request);

    // Before next-intl, which copies the request's headers for the render.
    if (cookies.kind === "write") {
      forwardSession(request.cookies, cookies.tokens);
    } else if (cookies.kind === "clear") {
      forwardNoSession(request.cookies);
    }

    const response = redirectTo
      ? NextResponse.redirect(new URL(redirectTo, request.url))
      : handleI18n(request);

    // On every response, next-intl's redirects included: the old refresh token
    // is spent, so a pair that does not reach the browser is a lost session.
    if (cookies.kind === "write") {
      writeSessionCookies(response.cookies, cookies.tokens);
    } else if (cookies.kind === "clear") {
      clearSessionCookies(response.cookies);
    }
    return response;
  };
}
