"use client";

import { ChevronsUpDown, CircleUser, LogOut } from "lucide-react";

import { LanguageOptions } from "@/components/i18n/language-switcher";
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

import { useSharedSignOut } from "./sign-out-failure";

export type UserMenuTexts = {
  /** Names the button, with the user's name after it. */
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
  // Not `useSignOut` here, as long as it has a failure to tell of: on a phone
  // this component is gone when the sheet closes (sign-out-failure.tsx).
  const { signOut, pending } = useSharedSignOut();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              // The texts are cut off, or hidden when the sidebar is collapsed.
              aria-label={
                user ? `${texts.account}: ${user.name}` : texts.account
              }
              aria-busy={pending || undefined}
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar aria-hidden="true">
                <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
                  {user?.initials || <CircleUser />}
                </AvatarFallback>
              </Avatar>
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate font-medium">
                  {user ? user.name : texts.account}
                </span>
                {user && (
                  <span className="truncate text-xs text-muted-foreground">
                    {user.email}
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
                  <span className="truncate">{user.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
              </>
            )}
            <LanguageOptions label={texts.language} />
            <DropdownMenuSeparator />
            <ThemeOptions labels={texts.theme} titled />
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                // The sheet would cover the page, which says when it failed.
                setOpenMobile(false);
                void signOut();
              }}
            >
              <LogOut aria-hidden="true" />
              {texts.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
