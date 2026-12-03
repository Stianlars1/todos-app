import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { SignOutForm } from "@/components/session/sign-out-form";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getCurrentUser } from "@/server/session/current-user";

// Everything outside the boundary is made when the app is built and is the same
// for everyone. Nothing about a user may be put there.
export default async function Home() {
  const [t, theme, language, logout] = await Promise.all([
    getTranslations("Placeholder"),
    getTranslations("Theme"),
    getTranslations("Language"),
    getTranslations("Buttons.logout"),
  ]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="font-wordmark text-2xl font-semibold tracking-tight">
        TaskBuddy
      </h1>
      <p className="text-sm text-muted-foreground">{t("building")}</p>
      {/* As high as the line it waits for, so that nothing moves. */}
      <p className="min-h-5 text-sm">
        <Suspense>
          <SignedInAs />
        </Suspense>
      </p>
      <div className="flex gap-1">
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
      <SignOutForm
        texts={{
          signOut: logout("title"),
          signingOut: logout("loadingTitle"),
          failed: logout("failed"),
        }}
      />
    </main>
  );
}

async function SignedInAs() {
  const [t, { firstName, lastName }] = await Promise.all([
    getTranslations("Placeholder"),
    getCurrentUser(),
  ]);
  return t("signedInAs", { name: `${firstName} ${lastName}` });
}
