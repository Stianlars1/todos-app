"use client";

import { Button } from "@/components/ui/button";

import { useSignOutPost } from "./use-sign-out";

type Texts = { signOut: string; signingOut: string };

/**
 * A plain form that the browser posts by itself, so signing out works before
 * the page has its scripts, and without them. With them, a second click sends
 * nothing more, and the button says that it is on its way.
 */
export function SignOutForm({ texts }: { texts: Texts }) {
  const { action, pending, start } = useSignOutPost();
  return (
    <form
      method="post"
      action={action}
      onSubmit={(event) => {
        if (!start()) event.preventDefault();
      }}
      className="flex flex-col items-center"
    >
      {/* Not `disabled`, which would take the focus away from it. */}
      <Button type="submit" variant="outline" aria-disabled={pending}>
        {pending ? texts.signingOut : texts.signOut}
      </Button>
    </form>
  );
}
