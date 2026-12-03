"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { SignOutForm } from "@/components/session/sign-out-form";
import { Button } from "@/components/ui/button";

/**
 * Takes the place of a page that could not be made, most often because the API
 * did not answer. In production the error says nothing more than that: the
 * server's log has the rest.
 *
 * The session is kept, and is there again when the API is. So the user must be
 * able to end it here too: the computer may be someone else's.
 */
export default function PageError({ retry }: { retry: () => void }) {
  const t = useTranslations("PageError");
  const logout = useTranslations("Buttons.logout");
  const [pending, startTransition] = useTransition();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <div role="alert" className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <Button
        variant="outline"
        // Not `disabled`, which would take the focus away from it.
        aria-disabled={pending}
        onClick={() => {
          if (!pending) startTransition(retry);
        }}
      >
        {pending ? t("retrying") : t("retry")}
      </Button>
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
