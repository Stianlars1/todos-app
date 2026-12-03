import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type Link from "next/link";
import type { ComponentProps, PropsWithChildren } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { AuthLink } from "./next-param";

// What Next does with a link, the browser tests have. Here is what the link is
// told: next/link is a stand-in that keeps what it was given.
type LinkProps = Pick<ComponentProps<typeof Link>, "href" | "prefetch">;
const mocks = vi.hoisted(() => ({
  link: vi.fn<(props: LinkProps) => void>(),
  query: "",
}));
vi.mock("next/link", () => ({
  default: ({ href, prefetch, children }: PropsWithChildren<LinkProps>) => {
    mocks.link({ href, prefetch });
    return <a>{children}</a>;
  },
}));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useSearchParams: () => new URLSearchParams(mocks.query),
}));

beforeEach(() => {
  mocks.link.mockReset();
  mocks.query = "";
});

const show = (href: "/sign-in" | "/sign-up") =>
  render(
    <NextIntlClientProvider locale="nb" messages={null}>
      <AuthLink href={href}>There</AuthLink>
    </NextIntlClientProvider>,
  );

for (const query of ["", "next=/nb/boards"]) {
  // A prefetch that is on its way when the form signs the user in is answered
  // with the way to the first page, and ends as a 404 in the console.
  it(`asks for nothing in advance on the way to sign-up${query && ", with `next`"}`, () => {
    mocks.query = query;
    show("/sign-up");
    expect(mocks.link).toHaveBeenLastCalledWith({
      href: query
        ? { pathname: "/nb/sign-up", query: { next: "/nb/boards" } }
        : "/nb/sign-up",
      prefetch: false,
    });
  });

  it(`leaves sign-up by a new document${query && ", with `next`"}`, () => {
    mocks.query = query;
    show("/sign-in");
    expect(screen.getByText("There").getAttribute("href")).toBe(
      query ? "/nb/sign-in?next=%2Fnb%2Fboards" : "/nb/sign-in",
    );
    expect(mocks.link).not.toHaveBeenCalled();
  });
}
