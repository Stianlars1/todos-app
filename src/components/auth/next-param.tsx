"use client";

import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { type ComponentProps, Suspense } from "react";

import { getPathname, Link } from "@/i18n/navigation";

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

type AuthLinkProps = Pick<ComponentProps<"a">, "className" | "children"> & {
  href: "/sign-in" | "/sign-up";
};

function LinkTo({
  href: pathname,
  next,
  ...props
}: AuthLinkProps & { next?: string }) {
  const locale = useLocale();
  const href = next ? { pathname, query: { next } } : pathname;
  // Not asked for in advance: what is on its way when the form signs the user
  // in comes to the gate with a session, is led to the first page, and Next
  // has no such part of a page there, which is a 404 in the console. The gate
  // cannot let it through, for Next hides from it that a request is a prefetch.
  if (pathname === "/sign-up") {
    return <Link href={href} prefetch={false} {...props} />;
  }
  // This one is on sign-up, where Google's script is. It lives as long as the
  // document and could read a password typed later, so the way to sign-in is a
  // new document, and not next/link.
  return <a href={getPathname({ href, locale })} {...props} />;
}

function LinkWithNext(props: AuthLinkProps) {
  return <LinkTo next={useNextParam()} {...props} />;
}

/** A link between the two pages that keeps `next`. */
export function AuthLink(props: AuthLinkProps) {
  return (
    <Suspense fallback={<LinkTo {...props} />}>
      <LinkWithNext {...props} />
    </Suspense>
  );
}
