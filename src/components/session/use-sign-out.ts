"use client";

import { useLocale } from "next-intl";
import { useRef, useState } from "react";

import { endSessionAction } from "@/server/session/actions";

/**
 * A browser may keep a whole document for its back button, though Next asks it not
 * to (`no-store`). This one has the user's data in it.
 */
function reloadKeptDocument({ persisted }: PageTransitionEvent) {
  if (!persisted) return;
  document.body.hidden = true;
  window.location.reload();
}

/**
 * Signs the user out and loads sign-in as a new document, so that nothing of the
 * user is left in this one. That also happens when the caller is hidden or gone
 * by the time the answer comes.
 *
 * `failed` is for telling the user, who may still be signed in: use this in a
 * component that is there to show it, not in a menu that closes.
 */
export function useSignOut() {
  const locale = useLocale();
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
  // `state` is only new after a render: a second click can come before it.
  const busy = useRef(false);

  // Not in a transition, which would hold back every navigation meanwhile.
  async function signOut(): Promise<void> {
    if (busy.current) return;
    busy.current = true;
    setState("pending");
    try {
      const { goTo } = await endSessionAction(locale);
      window.addEventListener("pageshow", reloadKeptDocument);
      // Busy until the new document is there.
      window.location.assign(goTo);
    } catch {
      busy.current = false;
      setState("failed");
    }
  }

  return { signOut, pending: state === "pending", failed: state === "failed" };
}
