import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthPanel } from "@/components/auth/auth-panel";
import { SignInForm } from "@/components/auth/sign-in-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.signIn");
  return { title: t("title") };
}

export default async function SignInPage() {
  const [t, shared] = await Promise.all([
    getTranslations("Auth.signIn"),
    getTranslations("Auth"),
  ]);

  return (
    <AuthPanel
      heading={t("title")}
      lead={t("lead")}
      other={{
        prompt: t("otherPrompt"),
        label: t("otherLink"),
        href: "/sign-up",
      }}
    >
      <SignInForm
        texts={{
          email: shared("fields.email"),
          emailPlaceholder: shared("fields.emailPlaceholder"),
          password: shared("fields.password"),
          passwordPlaceholder: t("passwordPlaceholder"),
          submit: t("submit"),
          submitting: t("submitting"),
          errors: {
            emailInvalid: shared("errors.emailInvalid"),
            passwordRequired: shared("errors.passwordRequired"),
          },
          alerts: {
            refused: {
              title: t("alerts.refused.title"),
              description: t("alerts.refused.description"),
            },
            messageTitle: t("alerts.messageTitle"),
            unavailable: {
              title: shared("alerts.unavailable.title"),
              description: shared("alerts.unavailable.description"),
            },
            outdated: {
              title: shared("alerts.outdated.title"),
              description: shared("alerts.outdated.description"),
            },
          },
        }}
      />
    </AuthPanel>
  );
}
