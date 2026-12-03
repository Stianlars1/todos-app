import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthPanel } from "@/components/auth/auth-panel";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.signUp");
  return { title: t("title") };
}

export default async function SignUpPage() {
  const t = await getTranslations("Auth.signUp");

  return (
    <AuthPanel
      heading={t("title")}
      lead={t("lead")}
      other={{
        prompt: t("otherPrompt"),
        label: t("otherLink"),
        href: "/sign-in",
      }}
      // On a phone the reCAPTCHA badge lies over the page's lower right corner:
      // the end of the page must be able to scroll clear of it.
      className="max-md:pb-16"
    />
  );
}
