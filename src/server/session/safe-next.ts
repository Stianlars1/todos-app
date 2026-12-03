import "server-only";

import { isWellFormed, leadsNowhereSignedIn } from "./paths";

// `next` says where to go after signing in. It is part of the address, so
// anyone can make a link with it: it must never lead out of the app.

const maxLength = 2_000;
// More than any real address is encoded, and few enough to be quick.
const maxDecodings = 5;
const here = new URL("https://app.invalid");

/** The address as the URL parser reads it, when it is a path in this app. */
function parseInside(value: string): URL | null {
  const [path = ""] = value.split(/[?#]/, 1);
  // The parser drops tabs and newlines and reads a backslash as a slash, and
  // next-intl stops reading at U+2028 and U+2029. No address made by the app
  // has any of them.
  if (/[\u0000-\u001f\u007f\u2028\u2029]/.test(value) || path.includes("\\")) {
    return null;
  }
  if (!value.startsWith("/") || !URL.canParse(value, here.href)) return null;
  const url = new URL(value, here);
  if (url.origin !== here.origin) return null;
  // "/.//evil.example" is a path here, but comes out as "//evil.example",
  // which is another host for whoever reads it next.
  if (url.pathname.startsWith("//")) return null;
  if (leadsNowhereSignedIn(url.pathname)) return null;
  return url;
}

/** U+2028 or U+2029 as `decodeOnce` gives them: a character for every byte. */
const separatorBytes = /\u00e2\u0080[\u00a8\u00a9]/;

/**
 * Decodes what can be decoded and leaves the rest, like the laxest reader. One
 * character for every byte, so UTF-8 is not put together again.
 */
function decodeOnce(path: string): string {
  return path.replace(/%([0-9a-f]{2})/gi, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  );
}

/**
 * The `next` parameter as path, query and fragment, or null when it is not a
 * path inside this app that makes sense after signing in. The value may be
 * anything that came with a request; a repeated parameter (an array) is refused.
 */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || value.length > maxLength) return null;
  const url = parseInside(value);
  if (!url || !isWellFormed(url.pathname)) return null;

  // Something later may decode the path once more: "/%2Fevil.example" must not
  // become "//evil.example" there. The query and the fragment cannot do that.
  let path = url.pathname;
  for (let count = 0; ; count += 1) {
    const decoded = decodeOnce(path);
    if (decoded === path) break;
    if (count === maxDecodings || separatorBytes.test(decoded)) return null;
    if (!parseInside(decoded)) return null;
    path = decoded;
  }

  const result = `${url.pathname}${url.search}${url.hash}`;
  return result.length > maxLength ? null : result;
}
