"use client";

import { useSearchParams } from "next/navigation";
import { type ComponentProps, Suspense } from "react";

import { Link } from "@/i18n/navigation";

// `next` in the address says where to go after signing in. It is only carried
// along here: the server action decides whether it is a place to go.
//
// The pages are static, and the query is only known when someone asks for one,
// so each reader of it sits in a Suspense boundary of its own.

function useNextParam(): string | undefined {
  const values = useSearchParams().getAll("next");
  return values.length === 1 ? values[0] : undefined;
}

function NextInput() {
  const next = useNextParam();
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

/** Sends `next` with the form. */
export function NextField() {
  return (
    <Suspense>
      <NextInput />
    </Suspense>
  );
}

type AuthLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  href: "/sign-in" | "/sign-up";
};

function LinkWithNext({ href, ...props }: AuthLinkProps) {
  const next = useNextParam();
  return (
    <Link href={next ? { pathname: href, query: { next } } : href} {...props} />
  );
}

/** A link between the two pages that keeps `next`. */
export function AuthLink(props: AuthLinkProps) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <LinkWithNext {...props} />
    </Suspense>
  );
}
