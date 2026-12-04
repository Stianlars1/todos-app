import { SquareKanban } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/server/session/current-user";

// The first page after signing in. There is nothing to show yet: the boards are
// the next phase, and the page says so.
//
// Everything outside the boundary is made when the app is built and is the same
// for everyone. Nothing about a user may be put there.
export default async function Start() {
  const t = await getTranslations("Placeholder");

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 md:p-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-wordmark text-2xl font-semibold tracking-tight">
          TaskBuddy
        </h1>
        {/* As high as the line it waits for, so that nothing moves. */}
        <div className="flex min-h-5 items-center text-sm text-muted-foreground">
          <Suspense fallback={<Skeleton className="h-3.5 w-44" />}>
            <SignedInAs />
          </Suspense>
        </div>
      </div>
      <section className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center">
        <SquareKanban
          aria-hidden="true"
          className="mb-1 size-8 text-muted-foreground"
        />
        <h2 className="text-base font-medium">{t("boards")}</h2>
        <p className="max-w-sm text-sm text-pretty text-muted-foreground">
          {t("building")}
        </p>
      </section>
    </div>
  );
}

async function SignedInAs() {
  const [t, { firstName, lastName }] = await Promise.all([
    getTranslations("Placeholder"),
    getCurrentUser(),
  ]);
  return (
    <p className="truncate">
      {t("signedInAs", { name: `${firstName} ${lastName}` })}
    </p>
  );
}
