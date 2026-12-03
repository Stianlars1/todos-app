import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthBoard } from "@/components/auth/auth-board";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export const metadata: Metadata = {
  title: { template: "%s | TaskBuddy", default: "TaskBuddy" },
};

// The board is in the layout, so its loop goes on when the visitor moves
// between signing in and signing up.
export default async function AuthLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const [theme, language] = await Promise.all([
    getTranslations("Theme"),
    getTranslations("Language"),
  ]);

  return (
    <div className="flex flex-1">
      <div className="flex w-full min-w-0 flex-col px-6 pt-6 pb-7 md:w-1/2 md:px-10 md:py-8">
        {/* As high as the logo: the buttons are higher on a wide screen and
            must not push the page down. */}
        <header className="flex h-10 items-center justify-between md:h-7">
          <div className="flex items-center gap-3 font-wordmark text-xl font-semibold tracking-[-0.01em] md:gap-2.5 md:text-[1.0625rem]">
            <Logo className="size-10 md:size-7" />
            <span>TaskBuddy</span>
          </div>
          <div className="-mr-2 flex gap-1">
            <LanguageSwitcher label={language("trigger")} />
            <ThemeToggle
              labels={{
                trigger: theme("trigger"),
                light: theme("light"),
                dark: theme("dark"),
                system: theme("system"),
              }}
            />
          </div>
        </header>
        <main className="flex flex-1 items-start justify-center pt-7 md:items-center md:py-6">
          {children}
        </main>
      </div>
      <AuthBoard className="hidden w-1/2 md:block" />
    </div>
  );
}
