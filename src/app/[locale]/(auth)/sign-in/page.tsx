import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthPanel } from "@/components/auth/auth-panel";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.signIn");
  return { title: t("title") };
}

export default async function SignInPage() {
  const t = await getTranslations("Auth.signIn");

  return (
    <AuthPanel
      heading={t("title")}
      lead={t("lead")}
      other={{
        prompt: t("otherPrompt"),
        label: t("otherLink"),
        href: "/sign-up",
      }}
    />
  );
}
