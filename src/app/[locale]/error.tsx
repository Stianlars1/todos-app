"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";

/**
 * Takes the place of a page that could not be made, most often because the API
 * did not answer. In production the error says nothing more than that: the
 * server's log has the rest.
 */
export default function PageError({ retry }: { retry: () => void }) {
  const t = useTranslations("PageError");
  const [pending, startTransition] = useTransition();

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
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
    </main>
  );
}
