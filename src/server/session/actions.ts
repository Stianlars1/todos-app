"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

import { clearSessionCookies } from "./cookies";
import { signInPath } from "./paths";

/**
 * Ends the session in this browser, and answers with the page to load: a path in
 * this app. It does not look at the session first: whoever asks only loses their
 * own cookies. When the proxy has just refreshed this same request, the new pair
 * is deleted with the old one.
 *
 * For a script (`useSignOut`), which must load that page as a new document. Next
 * only forgets the pages it keeps for a later visit. The one the user is on stays
 * in the document after a redirect, hidden, with the user's data in it.
 */
export async function endSessionAction(
  locale: unknown,
): Promise<{ goTo: string }> {
  clearSessionCookies(await cookies());
  return {
    goTo: getPathname({
      href: signInPath,
      locale: hasLocale(routing.locales, locale)
        ? locale
        : routing.defaultLocale,
    }),
  };
}

/**
 * The same for a form that the browser sends by itself. What it gets after the
 * redirect is a new document in any case.
 */
export async function signOutAction(data: FormData): Promise<void> {
  const { goTo } = await endSessionAction(data.get("locale"));
  redirect(goTo);
}
