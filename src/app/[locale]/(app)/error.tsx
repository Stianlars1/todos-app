"use client";

import { useTranslations } from "next-intl";

import { SignOutForm } from "@/components/session/sign-out-form";
import { PageErrorContent } from "@/components/shell/page-error";

/**
 * Takes the place of a page in the shell that could not be made, most often
 * because the API did not answer. The shell stays: its sidebar shows the user
 * menu without the user then (`SidebarUser`).
 *
 * The session is kept, and is there again when the API is. So the user must be
 * able to end it here too: the computer may be someone else's.
 */
export default function PageError({ retry }: { retry: () => void }) {
  const logout = useTranslations("Buttons.logout");

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <PageErrorContent retry={retry}>
        <SignOutForm
          texts={{
            signOut: logout("title"),
            signingOut: logout("loadingTitle"),
            failed: logout("failed"),
          }}
        />
      </PageErrorContent>
    </div>
  );
}
