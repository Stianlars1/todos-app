import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";
import { withSession } from "./server/session/gate";

// First the session: who is signed in, and who is sent to sign-in. Then
// next-intl, which sends a path without a locale to the remembered or the
// browser's language (/ -> /nb) and remembers the locale of the page visited.
export default withSession(createMiddleware(routing));

export const config = {
  // Everything except Next's own paths and the files that exist: those in
  // public/ and the four Next makes from src/app. Each is named in full. A rule
  // for "every path with a dot" also lets /en/boards.rsc past the gate, which is
  // the data of a page. Next reads this when it builds, so it must be one literal.
  matcher:
    "/((?!_next/|_vercel/|(?:favicon\\.ico|apple-icon\\.png|manifest\\.webmanifest|robots\\.txt|browserconfig\\.xml|favicon-(?:16x16|32x32)\\.png|android-chrome-(?:192x192|512x512)\\.png|mstile-(?:70x70|144x144|150x150|310x150|310x310)\\.png|safari-pinned-tab\\.svg|taskbuddy\\.png|taskbuddy-with-text-aside\\.png|taskbuddy_logo\\.svg|goodbye/(?:goodbye_(?:dark|light)|logo_on_(?:dark|light)mode)\\.svg)$).*)",
};
