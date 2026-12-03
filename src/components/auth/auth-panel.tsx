import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { AuthLink } from "./next-param";

type AuthPanelProps = {
  heading: string;
  lead: string;
  /** The line at the bottom that leads to the other page. */
  other: { prompt: string; label: string; href: "/sign-in" | "/sign-up" };
  className?: string;
  /** The form, and an alert above it: each is spaced like the parts around it. */
  children?: ReactNode;
};

/** The text column of the sign-in and sign-up pages, with room for the form. */
export function AuthPanel({
  heading,
  lead,
  other,
  className,
  children,
}: AuthPanelProps) {
  return (
    <div className={cn("flex w-full flex-col gap-6 md:max-w-95", className)}>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[1.75rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance md:text-[2rem]">
          {heading}
        </h1>
        <p className="text-[0.9375rem] leading-normal text-muted-foreground">
          {lead}
        </p>
      </div>
      {children}
      <p className="text-center text-sm leading-normal text-muted-foreground">
        {other.prompt}{" "}
        <AuthLink
          href={other.href}
          className="rounded-[2px] text-accent-foreground underline underline-offset-3 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {other.label}
        </AuthLink>
      </p>
    </div>
  );
}
