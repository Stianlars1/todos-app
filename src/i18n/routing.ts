import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "nb"],
  // Used when neither the remembered choice nor the browser's languages match.
  defaultLocale: "en",
  // Every path carries its locale (/en/..., /nb/...): the locale is then part
  // of the URL and never a request-time read in the layout.
  localePrefix: "always",
  // The locale last chosen or visited is kept in a cookie (NEXT_LOCALE) for a
  // year; without `maxAge` it would end with the browser session. A change in
  // the language menu is written by next-intl in the browser, and Safari keeps
  // cookies written by scripts for seven days at most.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

export type Locale = (typeof routing.locales)[number];

/** Each language under its own name, whatever the page's language is. */
export const localeNames: Record<Locale, string> = {
  en: "English",
  nb: "Norsk",
};
