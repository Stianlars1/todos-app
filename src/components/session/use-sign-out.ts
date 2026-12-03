"use client";

import { useLocale } from "next-intl";
import { useRef, useState } from "react";

import { getPathname } from "@/i18n/navigation";
import { signOutPath } from "@/lib/sign-out-path";

// Signing out is a POST that the browser sends by itself, from a form, with and
// without JavaScript. It is not a server action: an action that deletes cookies
// makes Next render the page again in its answer, and that render goes to
// sign-in inside this document, where the user's data stays, hidden, until
// another document arrives. The answer to a form the browser sent is a new
// document, always. When the post fails, the browser says so itself.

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
 * What a form that signs out needs: where to post, and `start`, which says
 * whether this post may go. Only the first one may: the document is on its way
 * out from then on, and stays `pending` until it is gone.
 */
export function useSignOutPost() {
  const action = getPathname({ href: signOutPath, locale: useLocale() });
  const [pending, setPending] = useState(false);
  // `pending` is only new after a render: a second click can come before it.
  const started = useRef(false);

  function start(): boolean {
    if (started.current) return false;
    started.current = true;
    setPending(true);
    window.addEventListener("pageshow", reloadKeptDocument);
    return true;
  }

  return { action, pending, start };
}

/**
 * Signs the user out from something that is not a form, such as an item in a
 * menu: `signOut()` makes the browser post a form of its own, which is not part
 * of the caller. So it also works when the caller is gone a moment later, like
 * a menu that closes.
 */
export function useSignOut() {
  const { action, pending, start } = useSignOutPost();

  function signOut(): void {
    if (!start()) return;
    const form = document.createElement("form");
    form.method = "post";
    form.action = action;
    form.hidden = true;
    document.body.append(form);
    // Sends no `submit` event, and React does not come between.
    form.submit();
  }

  return { signOut, pending };
}
