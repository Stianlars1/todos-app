"use client";

import { PageErrorContent } from "@/components/shell/page-error";

/**
 * Takes the place of everything under the root layout when that could not be
 * made: sign-in or sign-up, or the shell of the signed-in pages itself. It has
 * no sign-out, since most who see it are not signed in. A page in the shell
 * that fails gets `(app)/error.tsx`, which has, with the shell around it.
 */
export default function PageError({ retry }: { retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <PageErrorContent retry={retry} />
    </main>
  );
}
