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
import { type Place, placeOf, signInPath } from "./paths";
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
  /** Only the render, or the action, is not shown them. */
  | { kind: "hide" }
  | { kind: "write"; tokens: SessionTokens }
  | { kind: "clear" };

type Decision = {
  /** A path in this app; without one the request goes on. */
  redirectTo?: string;
  cookies: CookieChange;
};

const keep: CookieChange = { kind: "keep" };
const hide: CookieChange = { kind: "hide" };
const clear: CookieChange = { kind: "clear" };

const isRead = ({ method }: NextRequest) =>
  method === "GET" || method === "HEAD";

/**
 * Whether Next may take the request for a server action, by the same signs as
 * Next itself (`getServerActionRequestMetadata`): the action's id in a header
 * or, from a form that is sent without JavaScript, a body in parts. Next runs no
 * action for a urlencoded form, so that is an ordinary request.
 */
function canBeServerAction({ method, headers }: NextRequest): boolean {
  if (method !== "POST") return false;
  const contentType = headers.get("content-type") ?? "";
  return (
    headers.has("next-action") || contentType.startsWith("multipart/form-data")
  );
}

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

async function decide(
  request: NextRequest,
  place: Exclude<Place, { kind: "nowhere" }>,
): Promise<Decision> {
  const { pathname, search, searchParams } = request.nextUrl;
  // next-intl adds the locale with a redirect; the next request is gated.
  if (place.kind === "unlocalized") return { cookies: keep };

  const session = readSession(request.cookies);

  // Signing out must not get a new session on the way: a refresh here would
  // send a new pair along with the answer that deletes the old one. So the API
  // is not asked, and whoever has a session cookie, good or not, is let through
  // to the handler, which deletes it. Without any there is nothing to delete.
  // Sent to sign-in here, and not let through: Next shows the proxy
  // /en/sign-out.rsc as /en/sign-out (`normalizeRscURL` in web/adapter.js) and
  // then renders a page for it, so letting everyone through would open a way
  // past the gate. With a cookie that way is no wider than on any other page.
  if (place.kind === "sign-out") {
    return session.accessToken || session.refreshToken
      ? { cookies: keep }
      : { redirectTo: `/${place.locale}${signInPath}`, cookies: keep };
  }

  if (place.kind === "auth" && isRead(request)) {
    const { signedIn, cookies } = await checkSession(session);
    if (!signedIn) return { cookies };
    const next = searchParams.getAll("next");
    const target = safeNext(next.length === 1 ? next[0] : next);
    return { redirectTo: target ?? `/${place.locale}`, cookies };
  }

  if (session.accessToken) return { cookies: keep };

  let cookies = keep;
  if (session.refreshToken) {
    const result = await refreshOnce(session.refreshToken);
    if (result.status === "refreshed") {
      return { cookies: { kind: "write", tokens: result.tokens } };
    }
    // The session may be fine. The page is let through and shows the error.
    if (result.status === "unavailable") return { cookies: keep };
    // Rejected: the browser keeps the cookies all the same. Another server
    // instance may have used the token a moment ago, and its new cookies may be on
    // their way. The auth page, where the user goes now, looks again and deletes
    // if need be. This request has no session, and `getCurrentUser` must not take
    // the token for one the API gave no answer about.
    cookies = hide;
  }

  // An auth page is for everyone. A server action must check the session itself:
  // its caller expects an answer, not another page. What only looks like one can
  // still get the static shell of the page, so a shell must hold no user's data.
  // Everything else goes to sign-in, whatever its method: Next would answer a PUT
  // with the page too.
  if (place.kind === "auth" || canBeServerAction(request)) {
    return { cookies };
  }
  const next = safeNext(`${pathname}${search}`);
  const query = next ? `?${new URLSearchParams({ next })}` : "";
  return {
    redirectTo: `/${place.locale}${signInPath}${query}`,
    cookies,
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
    const place = placeOf(request.nextUrl.pathname);
    // Let through, it would be a page under /[locale] with "api" for a locale.
    if (place.kind === "nowhere") {
      return new NextResponse("Not found", { status: 404 });
    }
    const { redirectTo, cookies } = await decide(request, place);

    // Before next-intl, which copies the request's headers for the render.
    if (cookies.kind === "write") {
      forwardSession(request.cookies, cookies.tokens);
    } else if (cookies.kind !== "keep") {
      forwardNoSession(request.cookies);
    }

    // After a 303 the browser asks with GET. A 307 would repeat the method.
    const response = redirectTo
      ? NextResponse.redirect(
          new URL(redirectTo, request.url),
          isRead(request) ? 307 : 303,
        )
      : handleI18n(request);

    // On every response, next-intl's redirects included: the old refresh token
    // is spent, so a pair that does not reach the browser is a lost session.
    if (cookies.kind === "write") {
      writeSessionCookies(response.cookies, cookies.tokens);
    } else if (cookies.kind === "clear") {
      clearSessionCookies(response.cookies);
    }
    // Next marks a static page as good for every visitor (`s-maxage`). With one
    // user's cookies on it, it is not. Next leaves a header that is already set.
    if (cookies.kind === "write" || cookies.kind === "clear") {
      response.headers.set("cache-control", "private, no-store");
    }
    return response;
  };
}
