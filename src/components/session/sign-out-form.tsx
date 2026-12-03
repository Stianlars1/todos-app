"use client";

import { useLocale } from "next-intl";

import { Button } from "@/components/ui/button";
import { signOutAction } from "@/server/session/actions";

import { useSignOut } from "./use-sign-out";

type Texts = { signOut: string; signingOut: string; failed: string };

/**
 * A form, so that signing out is a POST and works without JavaScript. The browser
 * posts to `action` by itself then; with JavaScript the submit handler takes over.
 */
export function SignOutForm({ texts }: { texts: Texts }) {
  const { signOut, pending, failed } = useSignOut();
  return (
    <form
      action={signOutAction}
      onSubmit={(event) => {
        event.preventDefault();
        void signOut();
      }}
      className="flex flex-col items-center gap-2"
    >
      <input type="hidden" name="locale" value={useLocale()} />
      {/* Not `disabled`, which would take the focus away from it. */}
      <Button type="submit" variant="outline" aria-disabled={pending}>
        {pending ? texts.signingOut : texts.signOut}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {texts.failed}
        </p>
      )}
    </form>
  );
}
