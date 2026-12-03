import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

// Wrappers around Next's navigation that add the locale to every path.
export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
