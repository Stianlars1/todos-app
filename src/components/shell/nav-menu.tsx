"use client";

import { LayoutDashboard } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Link, usePathname } from "@/i18n/navigation";

export type NavTexts = {
  /** Names the list of pages for a screen reader. */
  label: string;
  overview: string;
};

// Only what exists. A page that comes gets its line here.
const pages = [{ href: "/", text: "overview", icon: LayoutDashboard }] as const;

function Pages({
  texts,
  current,
  onNavigate,
}: {
  texts: NavTexts;
  /** The path without its locale, or null while it is not known. */
  current: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label={texts.label}>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {pages.map(({ href, text, icon: Icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton
                  asChild
                  isActive={current === href}
                  tooltip={texts[text]}
                >
                  <Link
                    href={href}
                    aria-current={current === href ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    <Icon aria-hidden="true" />
                    <span>{texts[text]}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
}

/**
 * The pages, with the one that is showing marked. It reads the address, which
 * is not known when a page with a free path (the 404) is made at build time:
 * render it inside a <Suspense> with `NavMenuFallback`.
 */
export function NavMenu({ texts }: { texts: NavTexts }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  return (
    <Pages
      texts={texts}
      current={pathname}
      onNavigate={() => setOpenMobile(false)}
    />
  );
}

/** The same list with no page marked: nothing moves when the real one comes. */
export function NavMenuFallback({ texts }: { texts: NavTexts }) {
  return <Pages texts={texts} current={null} />;
}

/**
 * The logo and the wordmark, as a way to the first page. As high as the bar
 * beside it with the header's padding, collapsed or not, so that nothing under
 * it moves; collapsed, the sidebar is as wide as the logo and cuts the word off.
 */
export function SidebarBrand() {
  const { setOpenMobile } = useSidebar();
  return (
    <Link
      href="/"
      onClick={() => setOpenMobile(false)}
      className="flex h-8 items-center gap-2.5 overflow-hidden rounded-md px-0.5 font-wordmark text-[1.0625rem] font-semibold tracking-[-0.01em] ring-sidebar-ring outline-hidden focus-visible:ring-2"
    >
      <Logo className="size-7 shrink-0" />
      <span>TaskBuddy</span>
    </Link>
  );
}
