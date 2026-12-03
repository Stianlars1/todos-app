"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { themes, type Theme } from "./theme-provider";

export type ThemeToggleLabels = {
  /** Accessible name of the button, e.g. "Theme". */
  trigger: string;
} & Record<Theme, string>;

const icons = { light: Sun, dark: Moon, system: Monitor } as const;

function isTheme(value: string | undefined): value is Theme {
  return themes.some((theme) => theme === value);
}

const subscribeToNothing = () => () => {};

/**
 * The stored choice lives in the browser only, so the server and the first
 * client render show no selection; it appears once the component has hydrated.
 */
function useHydrated() {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

export function ThemeToggle({ labels }: { labels: ThemeToggleLabels }) {
  const { theme, setTheme } = useTheme();
  const hydrated = useHydrated();
  const selected = hydrated && isTheme(theme) ? theme : undefined;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={labels.trigger}>
          {/* The icon follows the theme that is showing, through CSS, so it is
              right before hydration too. */}
          <Sun aria-hidden="true" className="dark:hidden" />
          <Moon aria-hidden="true" className="hidden dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={selected}
          onValueChange={(value) => {
            if (isTheme(value)) setTheme(value);
          }}
        >
          {themes.map((value) => {
            const Icon = icons[value];
            return (
              <DropdownMenuRadioItem key={value} value={value}>
                <Icon aria-hidden="true" />
                {labels[value]}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
