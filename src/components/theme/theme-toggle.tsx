"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { isTheme, themes, type Theme } from "./themes";

export type ThemeToggleLabels = {
  /** Accessible name of the button, e.g. "Theme". */
  trigger: string;
} & Record<Theme, string>;

const icons = { light: Sun, dark: Moon, system: Monitor } as const;

/**
 * The themes, for a menu. With `titled` the group has `labels.trigger` as its
 * heading, for a menu that holds more than the themes.
 */
export function ThemeOptions({
  labels,
  titled = false,
}: {
  labels: ThemeToggleLabels;
  titled?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  // The stored choice is known in the browser only. The menu is rendered when
  // it opens, which is after hydration, so nothing here differs on the server.
  const selected = isTheme(theme) ? theme : undefined;

  return (
    <DropdownMenuRadioGroup
      aria-label={titled ? labels.trigger : undefined}
      value={selected}
      onValueChange={(value) => {
        if (isTheme(value)) setTheme(value);
      }}
    >
      {titled && (
        <DropdownMenuLabel aria-hidden="true">
          {labels.trigger}
        </DropdownMenuLabel>
      )}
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
  );
}

/** A button with the themes in a menu of its own. */
export function ThemeToggle({ labels }: { labels: ThemeToggleLabels }) {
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
        <ThemeOptions labels={labels} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
