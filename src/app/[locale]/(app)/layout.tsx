import { getTranslations } from "next-intl/server";

import { SignOutForm } from "@/components/session/sign-out-form";
import { AppSidebar } from "@/components/shell/app-sidebar";
import {
  ShellSidebarProvider,
  SidebarToggle,
} from "@/components/shell/sidebar-state";
import {
  SignOutFailed,
  SignOutProvider,
} from "@/components/shell/sign-out-failure";

/**
 * What the signed-in pages share: the sidebar (a sheet on a phone), a bar with
 * the button that collapses it, and the page in <main>. All of it is made when
 * the app is built, except the user at the foot of the sidebar, which waits
 * behind a <Suspense> of its own. A page renders its content, not a <main>.
 */
export default async function AppLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const [t, logout] = await Promise.all([
    getTranslations("Shell"),
    getTranslations("Buttons.logout"),
  ]);

  return (
    <SignOutProvider>
      <a
        href="#content"
        className="sr-only rounded-md bg-background px-3 py-2 text-sm font-medium ring-2 ring-ring focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        {t("skipToContent")}
      </a>
      <ShellSidebarProvider>
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center justify-between gap-2 border-b bg-background px-2">
            <SidebarToggle label={t("toggleSidebar")} />
            {/* The menu with sign-out needs scripts. Without them this button
                is the way out; with them neither the browser nor React makes
                anything of what is in here. */}
            <noscript>
              <SignOutForm
                texts={{
                  signOut: logout("title"),
                  signingOut: logout("loadingTitle"),
                  failed: logout("failed"),
                }}
              />
            </noscript>
          </header>
          <main
            id="content"
            // For the skip link: a target that cannot take focus only scrolls.
            tabIndex={-1}
            className="flex flex-1 flex-col outline-none"
          >
            <SignOutFailed text={logout("failed")} />
            {children}
          </main>
        </div>
      </ShellSidebarProvider>
    </SignOutProvider>
  );
}
