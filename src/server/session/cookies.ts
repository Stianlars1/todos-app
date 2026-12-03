import "server-only";

import { z } from "zod";

import type { SessionTokens } from "../api/auth";

// The only place that knows the names and attributes of the session cookies.
// They hold the API's two tokens and no user data.

type CookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  secure: boolean;
  maxAge: number;
  expires?: 0;
};

/** Fits `cookies()` in a server action and `NextResponse.cookies` in the proxy. */
export type CookieWriter = {
  set(name: string, value: string, options: CookieOptions): unknown;
};

/** Fits `cookies()` in a Server Component and `NextRequest.cookies`. */
export type CookieReader = {
  get(name: string): { value: string } | undefined;
};

/** Fits `NextRequest.cookies`: what the render will be given. */
type ForwardedCookies = {
  set(name: string, value: string): unknown;
  delete(name: string): unknown;
};

export type SessionCookies = {
  accessToken: string | undefined;
  refreshToken: string | undefined;
};

const minute = 60;
const day = 24 * 60 * minute;

// The access cookie goes a little before its token does, so that a token is
// not sent to the API in its last moments. "No access cookie, but a refresh
// cookie" then always means: refresh now.
const accessMargin = minute;
const accessFallback = 5 * minute;
const refreshFallback = 30 * day;

const isProduction = () => process.env.NODE_ENV === "production";

function cookieNames() {
  // A browser takes a `__Host-` cookie only when it is Secure, for the whole
  // host and without a domain, so no other host under the domain can set it.
  const prefix = isProduction() ? "__Host-" : "";
  return { access: `${prefix}tb_access`, refresh: `${prefix}tb_refresh` };
}

/** Also used to delete: a browser only drops a cookie whose attributes match. */
function cookieOptions(maxAge: number): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isProduction(),
    maxAge,
    // Next writes the proxy's cookies to the response a second time and loses a
    // `Max-Age` of 0 there (16.4): without a date in the past, the browser would
    // keep an empty cookie.
    ...(maxAge === 0 && { expires: 0 }),
  };
}

const claimsSchema = z.object({ exp: z.number() });

/**
 * Seconds until the token expires, at least 0. The token is not verified: it
 * comes straight from the API, and the answer only sets a cookie's lifetime.
 */
function secondsLeft(token: string): number | undefined {
  try {
    const payload = Buffer.from(token.split(".")[1] ?? "", "base64url");
    const { exp } = claimsSchema.parse(JSON.parse(payload.toString("utf8")));
    return Math.max(0, Math.floor(exp - Date.now() / 1000));
  } catch {
    return undefined;
  }
}

export function writeSessionCookies(
  store: CookieWriter,
  { accessToken, refreshToken }: SessionTokens,
): void {
  const names = cookieNames();
  const accessLeft = secondsLeft(accessToken);
  const accessMaxAge =
    accessLeft === undefined
      ? accessFallback
      : Math.max(0, accessLeft - accessMargin);
  const refreshMaxAge = secondsLeft(refreshToken) ?? refreshFallback;
  store.set(names.access, accessToken, cookieOptions(accessMaxAge));
  store.set(names.refresh, refreshToken, cookieOptions(refreshMaxAge));
}

export function clearSessionCookies(store: CookieWriter): void {
  const names = cookieNames();
  store.set(names.access, "", cookieOptions(0));
  store.set(names.refresh, "", cookieOptions(0));
}

export function readSession(store: CookieReader): SessionCookies {
  const names = cookieNames();
  return {
    // An empty cookie is no cookie.
    accessToken: store.get(names.access)?.value || undefined,
    refreshToken: store.get(names.refresh)?.value || undefined,
  };
}

/** Lets the render of this very request see tokens the proxy just got. */
export function forwardSession(
  cookies: ForwardedCookies,
  { accessToken, refreshToken }: SessionTokens,
): void {
  const names = cookieNames();
  cookies.set(names.access, accessToken);
  cookies.set(names.refresh, refreshToken);
}

/** Hides cookies the proxy is deleting from the render of this very request. */
export function forwardNoSession(cookies: ForwardedCookies): void {
  const names = cookieNames();
  cookies.delete(names.access);
  cookies.delete(names.refresh);
}
