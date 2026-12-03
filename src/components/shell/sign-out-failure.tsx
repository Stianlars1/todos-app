"use client";

import { createContext, type ReactNode, use } from "react";

import { useSignOut } from "@/components/session/use-sign-out";

// Everything the shell has for a sign-out that failed is in this file. It is
// here because the menu with sign-out comes and goes (on a phone it is in a
// sheet, which is taken out of the document when it closes), while the failure
// must be said somewhere that stays. When `useSignOut` no longer has `failed`,
// delete the file: the menu then calls `useSignOut` itself.

const SignOutContext = createContext<ReturnType<typeof useSignOut> | null>(
  null,
);

/** Holds the one sign-out of the shell, around the menu and `SignOutFailed`. */
export function SignOutProvider({ children }: { children: ReactNode }) {
  return <SignOutContext value={useSignOut()}>{children}</SignOutContext>;
}

export function useSharedSignOut() {
  const value = use(SignOutContext);
  if (!value) throw new Error("useSharedSignOut needs a SignOutProvider.");
  return value;
}

/** Says that signing out failed. The user may still be signed in. */
export function SignOutFailed({ text }: { text: string }) {
  const { failed } = useSharedSignOut();
  if (!failed) return null;
  return (
    <p
      role="alert"
      className="border-b bg-card px-4 py-2 text-center text-sm text-destructive"
    >
      {text}
    </p>
  );
}
