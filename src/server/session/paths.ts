import "server-only";

import { type Locale, routing } from "@/i18n/routing";

/** Where signed-out people are sent, under the locale. */
export const signInPath = "/sign-in";
const authPaths = [signInPath, "/sign-up"];

export type Place =
  /** No locale in the path (or not a valid path): next-intl deals with it. */
  { kind: "unlocalized" } | { kind: "auth" | "protected"; locale: Locale };

/**
 * The path as next-intl reads it before it looks for a locale (`decodePathname`
 * and `sanitizePathname` in next-intl/middleware). It rewrites /%65n/boards to
 * /en/boards, so a gate that read the raw path would let that one through.
 */
function canonicalPath(pathname: string): string | undefined {
  try {
    return decodeURI(pathname.replace(/%25/g, "%2525"))
      .replace(/\\/g, "%5C")
      .replace(/[\t\n\r]/g, "")
      .replace(/\/+/g, "/");
  } catch {
    return undefined;
  }
}

/**
 * next-intl takes what follows the locale with `(.*)` (`getNormalizedPathname`),
 * which ends at a line or paragraph separator: "/en/sign-in\u2028x" is shown as
 * /en/sign-in. The other two line ends are gone by then, see `canonicalPath`.
 */
function splitLocale(path: string): { locale?: Locale; rest: string } {
  const [, first = "", ...others] = path.split("/");
  const locale = routing.locales.find(
    (candidate) => candidate === first.toLowerCase(),
  );
  if (!locale) return { rest: path };
  const [rest = ""] = others.join("/").split(/[\u2028\u2029]/, 1);
  return { locale, rest: `/${rest}` };
}

const isAuthPath = (rest: string) =>
  authPaths.includes(rest.replace(/\/$/, ""));

/** False for a path with a broken `%` sequence, which Next answers with 500. */
export function isWellFormed(pathname: string): boolean {
  return canonicalPath(pathname) !== undefined;
}

export function placeOf(pathname: string): Place {
  const { locale, rest } = splitLocale(canonicalPath(pathname) ?? "/");
  if (!locale) return { kind: "unlocalized" };
  return { kind: isAuthPath(rest) ? "auth" : "protected", locale };
}

/** Also true without a locale: next-intl adds one and ends on the same page. */
export function leadsToAuthPage(pathname: string): boolean {
  return isAuthPath(splitLocale(canonicalPath(pathname) ?? pathname).rest);
}
