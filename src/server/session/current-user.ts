import "server-only";

import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { cache } from "react";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { ApiError, isApiError } from "../api/errors";
import { type BasicUser, getBasicUser } from "../api/user";
import { readSession } from "./cookies";
import { signInPath } from "./paths";

/**
 * The signed-in user, or a redirect to sign-in. The proxy takes an access cookie
 * at its word; this asks the API, so everything that shows or changes a user's
 * data starts here.
 *
 * It reads cookies: call it in a component inside a <Suspense> boundary, never
 * at the top of a page or a layout. Within one render the API is asked once. The
 * answer is kept nowhere else. A server action passes the locale: it cannot read
 * the one in the address.
 *
 * Throws an `ApiError` when the API is away. That is no reason to sign anyone
 * out, and `src/app/[locale]/error.tsx` shows it.
 */
export const getCurrentUser = cache(
  async (locale?: Locale): Promise<BasicUser> => {
    const { accessToken, refreshToken } = readSession(await cookies());

    if (accessToken) {
      try {
        return await getBasicUser(accessToken);
      } catch (error) {
        if (!isApiError(error) || error.kind !== "unauthorized") throw error;
      }
    } else if (refreshToken) {
      // The proxy would have refreshed, had the API given a usable answer, and
      // would have hidden a token that was rejected (gate.ts). Not tried here: the
      // API takes the token once, and a render cannot store the new pair.
      throw new ApiError("network");
    }

    // The cookies stay, since a render cannot delete them. The proxy does it on
    // the sign-in page, where it asks the API about them again (gate.ts).
    return redirect({
      href: signInPath,
      locale: locale ?? (await getLocale()),
    });
  },
);
