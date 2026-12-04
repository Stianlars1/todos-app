"use client";

import { PanelLeft } from "lucide-react";
import { type ReactNode, useState } from "react";

import { Button } from "@/components/ui/button";
import { SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

// Whether the sidebar is collapsed is remembered in this browser. Not in a
// cookie: the server would have to read it for every page, and the shell is
// made when the app is built.
const storedAs = "sidebar";
const collapsed = "collapsed";

function readOpen(): boolean {
  try {
    return window.localStorage.getItem(storedAs) !== collapsed;
  } catch {
    return true;
  }
}

function writeOpen(open: boolean): void {
  try {
    if (open) window.localStorage.removeItem(storedAs);
    else window.localStorage.setItem(storedAs, collapsed);
  } catch {
    // A browser that refuses: the choice lasts as long as the document.
  }
}

/**
 * Runs while the browser reads the document, inside the sidebar and before
 * anything in it is painted: the server always sends the sidebar open, and
 * React knows the stored choice only after hydration. Written for the sidebar
 * of components/ui/sidebar.tsx, which is styled by these two attributes.
 */
const beforePaint = `(function(){try{if(localStorage.getItem(${JSON.stringify(storedAs)})===${JSON.stringify(collapsed)}){var s=document.currentScript.closest('[data-slot="sidebar"]');if(s){s.setAttribute("data-state","collapsed");s.setAttribute("data-collapsible","icon")}}}catch(e){}})()`;

/**
 * The sidebar with its remembered state. The server always says open. The
 * browser starts from the stored choice, in its very first render: a change
 * right after hydration would reach the parts of the shell that are still on
 * their way from the server (the user, the page), and React would throw away
 * their HTML and render them again. What the server sent differs from that
 * first render in two attributes, which `SidebarStateScript` has set already.
 */
export function ShellSidebarProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(
    () => typeof window === "undefined" || readOpen(),
  );
  return (
    <TooltipProvider>
      <SidebarProvider
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          writeOpen(next);
        }}
      >
        {children}
      </SidebarProvider>
    </TooltipProvider>
  );
}

/**
 * Goes first inside the sidebar. A script that React adds to a document later
 * (the sheet on a phone) is never run by the browser; there it is plain text,
 * which also keeps React from warning about it.
 */
export function SidebarStateScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: beforePaint }}
    />
  );
}

/**
 * Collapses the sidebar, or opens the sheet on a phone. It does not say which
 * state it is in (`aria-expanded`): the server cannot know, and on a phone the
 * same button means something else.
 */
export function SidebarToggle({ label }: { label: string }) {
  const { toggleSidebar, toggleRef } = useSidebar();
  return (
    <Button
      ref={toggleRef}
      variant="ghost"
      size="icon"
      aria-label={label}
      onClick={toggleSidebar}
    >
      <PanelLeft aria-hidden="true" />
    </Button>
  );
}
