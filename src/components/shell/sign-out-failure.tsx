"use client";

import { createContext, type ReactNode, use } from "react";

import { useSignOut } from "@/components/session/use-sign-out";

// One sign-out for the shell, held where the menu that uses it comes and goes.

const SignOutContext = createContext<ReturnType<typeof useSignOut> | null>(
  null,
);

/** Holds the one sign-out of the shell, around the menu. */
export function SignOutProvider({ children }: { children: ReactNode }) {
  return <SignOutContext value={useSignOut()}>{children}</SignOutContext>;
}

export function useSharedSignOut() {
  const value = use(SignOutContext);
  if (!value) throw new Error("useSharedSignOut needs a SignOutProvider.");
  return value;
}
