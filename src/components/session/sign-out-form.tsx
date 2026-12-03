"use client";

import { useLocale } from "next-intl";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { signOutAction } from "@/server/session/actions";

type Texts = { signOut: string; signingOut: string };

/** A form, so that signing out is a POST and works without JavaScript. */
export function SignOutForm({ texts }: { texts: Texts }) {
  return (
    <form action={signOutAction}>
      <input type="hidden" name="locale" value={useLocale()} />
      <SignOutButton texts={texts} />
    </form>
  );
}

function SignOutButton({ texts }: { texts: Texts }) {
  const { pending } = useFormStatus();
  return (
    // Not `disabled`, which would take the focus away from it. A second click
    // does no harm: there is nothing left to sign out of.
    <Button type="submit" variant="outline" aria-disabled={pending}>
      {pending ? texts.signingOut : texts.signOut}
    </Button>
  );
}
