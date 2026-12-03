import { getTranslations } from "next-intl/server";

import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default async function Home() {
  const [t, theme, language] = await Promise.all([
    getTranslations("Placeholder"),
    getTranslations("Theme"),
    getTranslations("Language"),
  ]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="font-wordmark text-2xl font-semibold tracking-tight">
        TaskBuddy
      </h1>
      <p className="text-sm text-muted-foreground">{t("building")}</p>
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
    </main>
  );
}
