"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useTransition } from "react";

import { Button } from "@/components/ui/button";

/**
 * What an error page says and offers, for the `error.tsx` files to put in their
 * own frame. Most often the API did not answer. In production the error says
 * nothing more than that: the server's log has the rest.
 *
 * `children` come after the button that tries again: the signed-in pages put
 * sign-out there.
 */
export function PageErrorContent({
  retry,
  children,
}: {
  retry: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("PageError");
  const [pending, startTransition] = useTransition();

  return (
    <>
      <div role="alert" className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </div>
      <Button
        variant="outline"
        // Not `disabled`, which would take the focus away from it.
        aria-disabled={pending}
        onClick={() => {
          if (!pending) startTransition(retry);
        }}
      >
        {pending ? t("retrying") : t("retry")}
      </Button>
      {children}
    </>
  );
}
