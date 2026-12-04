import { getTranslations } from "next-intl/server";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/initials";
import { isApiError } from "@/server/api/errors";
import { getCurrentUser } from "@/server/session/current-user";

import {
  NavMenu,
  NavMenuFallback,
  type NavTexts,
  SidebarBrand,
} from "./nav-menu";
import { SidebarStateScript } from "./sidebar-state";
import { type Identity, UserMenu, type UserMenuTexts } from "./user-menu";

/**
 * The sidebar of the signed-in pages: the logo, the pages and the user. All of
 * it but the user is made when the app is built, and is the same for everyone.
 */
export async function AppSidebar() {
  const [shell, pages, language, theme, logout] = await Promise.all([
    getTranslations("Shell"),
    getTranslations("Sidebar"),
    getTranslations("Language"),
    getTranslations("Theme"),
    getTranslations("Buttons.logout"),
  ]);
  const navTexts: NavTexts = {
    label: shell("navigation"),
    overview: pages("Overview"),
  };
  const userTexts: UserMenuTexts = {
    account: shell("account"),
    language: language("trigger"),
    signOut: logout("title"),
    theme: {
      trigger: theme("trigger"),
      light: theme("light"),
      dark: theme("dark"),
      system: theme("system"),
    },
  };

  return (
    <Sidebar
      collapsible="icon"
      mobileTitle={shell("sidebarTitle")}
      mobileDescription={shell("sidebarDescription")}
    >
      <SidebarStateScript />
      <SidebarHeader>
        <SidebarBrand />
      </SidebarHeader>
      <SidebarContent>
        <Suspense fallback={<NavMenuFallback texts={navTexts} />}>
          <NavMenu texts={navTexts} />
        </Suspense>
      </SidebarContent>
      <SidebarFooter>
        <Suspense fallback={<UserSkeleton />}>
          <SidebarUser texts={userTexts} />
        </Suspense>
      </SidebarFooter>
    </Sidebar>
  );
}

/** As large as the button it waits for, collapsed or not: nothing moves. */
function UserSkeleton() {
  return (
    <div className="flex h-12 items-center gap-2 p-2 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="grid flex-1 gap-1.5 group-data-[collapsible=icon]:hidden">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  );
}

/**
 * Reads the session, so it sits inside a <Suspense>. The API also has an
 * address of a picture: it is not passed on, since the browser would load it
 * from whatever host it names. Initials stand in for it.
 *
 * When the API is away the menu is shown without the user, so that the shell
 * stays and the page can say what is wrong (error.tsx). A user the API does
 * not know is sent to sign-in by `getCurrentUser`, here as everywhere.
 */
export async function SidebarUser({ texts }: { texts: UserMenuTexts }) {
  let user: Identity | null = null;
  try {
    const { firstName, lastName, email } = await getCurrentUser();
    user = {
      name: `${firstName} ${lastName}`.trim() || email,
      email,
      initials: initials({ firstName, lastName, email }),
    };
  } catch (error) {
    unstable_rethrow(error);
    if (!isApiError(error)) throw error;
    // The page may ask for no user itself, like the 404: then only this line says
    // that something is wrong. The message names the kind and the status. The
    // error is left out, since its cause names the API's address.
    console.error(`The sidebar is shown without the user. ${error.message}`);
  }
  return <UserMenu user={user} texts={texts} />;
}
