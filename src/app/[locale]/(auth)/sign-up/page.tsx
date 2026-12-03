import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthPanel } from "@/components/auth/auth-panel";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { bypassesRecaptcha } from "@/server/recaptcha/bypass";
import { recaptchaSiteKey } from "@/server/recaptcha/verify";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.signUp");
  return { title: t("title") };
}

export default async function SignUpPage() {
  const [t, shared] = await Promise.all([
    getTranslations("Auth.signUp"),
    getTranslations("Auth"),
  ]);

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
    >
      <SignUpForm
        // The page is static, so both are decided when the app is built.
        siteKey={bypassesRecaptcha() ? undefined : recaptchaSiteKey()}
        texts={{
          firstName: shared("fields.firstName"),
          firstNamePlaceholder: shared("fields.firstNamePlaceholder"),
          lastName: shared("fields.lastName"),
          lastNamePlaceholder: shared("fields.lastNamePlaceholder"),
          email: shared("fields.email"),
          emailPlaceholder: shared("fields.emailPlaceholder"),
          password: shared("fields.password"),
          passwordPlaceholder: t("passwordPlaceholder"),
          passwordHint: t("passwordHint"),
          submit: t("submit"),
          submitting: t("submitting"),
          errors: {
            firstNameRequired: shared("errors.firstNameRequired"),
            lastNameRequired: shared("errors.lastNameRequired"),
            nameTooLong: shared("errors.nameTooLong"),
            nameHasBrackets: shared("errors.nameHasBrackets"),
            emailInvalid: shared("errors.emailInvalid"),
            passwordTooShort: shared("errors.passwordTooShort"),
            passwordTooSimple: shared("errors.passwordTooSimple"),
            passwordTooLong: shared("errors.passwordTooLong"),
          },
          alerts: {
            refused: {
              title: t("alerts.refused.title"),
              description: t("alerts.refused.description"),
            },
            messageTitle: t("alerts.messageTitle"),
            robot: {
              title: shared("alerts.robot.title"),
              description: shared("alerts.robot.description"),
            },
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
