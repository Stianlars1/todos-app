import createMiddleware from "next-intl/middleware";

import { routing } from "./i18n/routing";

// Sends a path without a locale to the remembered or the browser's language
// (/ -> /nb) and remembers the locale of the page visited.
export default createMiddleware(routing);

export const config = {
  // Everything except Next's own paths and files with an extension.
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
