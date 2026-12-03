"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";

import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

import { clearSessionCookies } from "./cookies";
import { signInPath } from "./paths";

/**
 * Ends the session in this browser. It does not look at the session first:
 * whoever asks only loses their own cookies. When the proxy has just refreshed
 * this same request, the new pair is deleted with the old one.
 *
 * A change of cookies in an action also makes the browser forget the pages it
 * keeps, so the back button does not bring the user's data back.
 */
export async function signOutAction(data: FormData): Promise<void> {
  clearSessionCookies(await cookies());
  const locale = data.get("locale");
  redirect({
    href: signInPath,
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
  });
}
