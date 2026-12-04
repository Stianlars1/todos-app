"use client";

import { useLocale } from "next-intl";

import { getPathname } from "@/i18n/navigation";
import { signOutPath } from "@/lib/sign-out-path";

// Signing out is a POST that the browser sends by itself, from a form, with and
// without JavaScript. It is not a server action: an action that deletes cookies
// makes Next render the page again in its answer, and that render goes to
// sign-in inside this document, where the user's data stays, hidden, until
// another document arrives. The answer to a form the browser sent is a new
// document, always. When the post fails, the browser says so itself.
//
// Nothing here remembers that a post is on its way. The browser can give it up
// (the stop button, or Back) and keep the page without telling it, and a button
// that waits for that post is dead. A second post does no harm: it deletes the
// same cookies.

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
 * What a form that signs out needs: where to post, and `leave`, to call when it
 * is sent.
 */
export function useSignOutPost() {
  const action = getPathname({ href: signOutPath, locale: useLocale() });
  // The same function each time, so it is there once however often this is called.
  const leave = () => window.addEventListener("pageshow", reloadKeptDocument);
  return { action, leave };
}

/**
 * Signs the user out from something that is not a form, such as an item in a
 * menu: `signOut()` makes the browser post a form of its own, which is not part
 * of the caller. So it also works when the caller is gone a moment later, like
 * a menu that closes.
 */
export function useSignOut() {
  const { action, leave } = useSignOutPost();

  function signOut(): void {
    leave();
    const form = document.createElement("form");
    form.method = "post";
    form.action = action;
    form.hidden = true;
    document.body.append(form);
    // Sends no `submit` event, and React does not come between.
    form.submit();
  }

  return { signOut };
}
