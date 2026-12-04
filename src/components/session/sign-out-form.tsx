"use client";

import { Button } from "@/components/ui/button";

import { useSignOutPost } from "./use-sign-out";

/**
 * A plain form that the browser posts by itself, so signing out works before
 * the page has its scripts, and without them.
 */
export function SignOutForm({ label }: { label: string }) {
  const { action, leave } = useSignOutPost();
  return (
    <form
      method="post"
      action={action}
      onSubmit={leave}
      className="flex flex-col items-center"
    >
      <Button type="submit" variant="outline">
        {label}
      </Button>
    </form>
  );
}
