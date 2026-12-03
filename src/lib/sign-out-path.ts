/**
 * Where the browser posts to sign out, under the locale. The form in the browser
 * and the gate on the server must agree on it, so it is in a file both can read.
 * The handler is `src/app/[locale]/sign-out/route.ts`.
 */
export const signOutPath = "/sign-out";
