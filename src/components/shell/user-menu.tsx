"use client";

import { ChevronsUpDown, CircleUser, LogOut } from "lucide-react";

import { LanguageOptions } from "@/components/i18n/language-switcher";
import { useSignOut } from "@/components/session/use-sign-out";
import {
  ThemeOptions,
  type ThemeToggleLabels,
} from "@/components/theme/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export type UserMenuTexts = {
  /** Names the button, with the user's name and address after it. */
  account: string;
  language: string;
  signOut: string;
  theme: ThemeToggleLabels;
};

/** What the menu shows of the user. No picture: see `SidebarUser`. */
export type Identity = { name: string; email: string; initials: string };

/**
 * The button at the foot of the sidebar and its menu: who is signed in, the
 * language, the theme and signing out. Without `user` (the API is away) the
 * rest is still there.
 */
export function UserMenu({
  user,
  texts,
}: {
  user: Identity | null;
  texts: UserMenuTexts;
}) {
  // Posts a form of its own, so it does not matter that this menu closes.
  const { signOut } = useSignOut();
  const { isMobile } = useSidebar();

  // A user without a name is called by the address, which is enough to say once.
  const address = user && user.email !== user.name ? user.email : null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar aria-hidden="true">
                <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
                  {user?.initials || <CircleUser />}
                </AvatarFallback>
              </Avatar>
              {/* Its name is the text in it, also what is cut off, or has no
                  room in a collapsed sidebar. This goes first. */}
              {user && <span className="sr-only">{texts.account}: </span>}
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate font-medium">
                  {user ? user.name : texts.account}
                </span>
                {address && (
                  <span className="truncate text-xs text-muted-foreground">
                    {address}
                  </span>
                )}
              </span>
              <ChevronsUpDown aria-hidden="true" className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "top" : "right"}
            align={isMobile ? "start" : "end"}
            className="min-w-56"
          >
            {user && (
              <>
                <DropdownMenuLabel className="grid font-normal">
                  <span className="truncate text-sm font-medium text-popover-foreground">
                    {user.name}
                  </span>
                  {address && <span className="truncate">{address}</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            )}
            <LanguageOptions label={texts.language} />
            <DropdownMenuSeparator />
            <ThemeOptions labels={texts.theme} titled />
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => signOut()}>
              <LogOut aria-hidden="true" />
              {texts.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
