"use client";

import { Languages } from "lucide-react";
import { useLocale } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePathname, useRouter } from "@/i18n/navigation";
import { localeNames, routing, type Locale } from "@/i18n/routing";

function isLocale(value: string): value is Locale {
  return routing.locales.some((locale) => locale === value);
}

/**
 * The languages, for a menu: choosing one shows the same page in it. next-intl
 * stores the choice in a cookie, which the proxy reads when a path comes
 * without a locale. With `label` the group has a heading, for a menu that holds
 * more than the languages.
 */
export function LanguageOptions({ label }: { label?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <DropdownMenuRadioGroup
      aria-label={label}
      value={locale}
      onValueChange={(value) => {
        if (!isLocale(value)) return;
        // `pathname` has no query or fragment: keep both, a link from a
        // mail (?token=...) must survive a change of language.
        const { search, hash } = window.location;
        router.replace(`${pathname}${search}${hash}`, { locale: value });
      }}
    >
      {label && (
        <DropdownMenuLabel aria-hidden="true">{label}</DropdownMenuLabel>
      )}
      {routing.locales.map((value) => (
        <DropdownMenuRadioItem key={value} value={value} lang={value}>
          {localeNames[value]}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** A button with the languages in a menu of its own. */
export function LanguageSwitcher({ label }: { label: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label}>
          <Languages aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <LanguageOptions />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
