import type { NextRequest } from "next/server";

import { signOut } from "@/server/session/sign-out";

// POST only: a link, an image or a prefetch must never sign anyone out. Next
// answers every other method with 405.
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/[locale]/sign-out">,
) {
  return signOut(request.headers, (await params).locale);
}
