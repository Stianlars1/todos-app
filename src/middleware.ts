import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import {
  addReturnToCookieToResponse,
  handleTokenRefresh,
  isProtectedPath,
  isPublicPath,
  isRootPath,
  redirectToSignIn,
} from "@/middlewareUtils";
import { isTokenExpired } from "@/utils/token";
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_USER_TOKEN,
} from "@/utils/cookiesConstants";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

// Resolve the user's preferred locale directly from the cookie payload set at
// login. Avoids a per-request server-action + API round trip that previously
// ran on every root-path hit. Falls back to the next-intl default.
const resolveLocaleFromCookie = (req: NextRequest): string => {
  const userCookie = req.cookies.get(COOKIE_USER_TOKEN)?.value;
  if (userCookie) {
    try {
      const parsed = JSON.parse(userCookie) as { locale?: string | null };
      if (parsed.locale && routing.locales.includes(parsed.locale as "en" | "nb")) {
        return parsed.locale;
      }
    } catch {
      // Fall through to default.
    }
  }
  return routing.defaultLocale;
};

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Static files / assets — bail early.
  if (pathname.startsWith("/_next") || pathname.includes(".")) {
    return NextResponse.next();
  }

  const accessToken = req.cookies.get(COOKIE_ACCESS_TOKEN)?.value;
  const refreshToken = req.cookies.get(COOKIE_REFRESH_TOKEN)?.value;

  let res = NextResponse.next();
  res = await addReturnToCookieToResponse(req, res);

  if (isPublicPath(pathname)) {
    if (isRootPath(pathname)) {
      const locale = resolveLocaleFromCookie(req);
      // Resolve against req.url so the redirect target is an absolute URL
      // regardless of host/proto. `new URL('/en')` alone throws.
      return NextResponse.redirect(new URL(`/${locale}`, req.url));
    }
    if (refreshToken) {
      return handleTokenRefresh(req, res, false);
    }
    return res;
  }

  if (isProtectedPath(pathname)) {
    if (!accessToken && !refreshToken) {
      return redirectToSignIn(req);
    }

    if (!accessToken || isTokenExpired(accessToken)) {
      if (!refreshToken) {
        return redirectToSignIn(req);
      }
      res = await handleTokenRefresh(req, res, true);
      const newAccessToken = res.cookies.get(COOKIE_ACCESS_TOKEN)?.value;
      if (!newAccessToken) {
        return redirectToSignIn(req);
      }
    }
  }

  return res;
}

export const config = {
  // One matcher: skip API routes, Next internals, favicons, manifest assets,
  // and anything with a file extension. Previously the config had three
  // overlapping patterns that accreted during experimentation.
  matcher: [
    "/((?!api|trpc|_next|_vercel|favicon.ico|sitemap.xml|robots.txt|logo|logo2|spline|web-app-manifest-.*|.*\\..*).*)",
  ],
};
