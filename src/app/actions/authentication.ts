"use server";
import { cookies } from "next/headers";
import { cache } from "react";
import { isTokenExpired } from "@/utils/token";
import { COOKIE_ACCESS_TOKEN } from "@/utils/cookiesConstants";

export const verifyAuthentication = cache(async () => {
  const accessToken = (await cookies()).get(COOKIE_ACCESS_TOKEN)?.value;
  if (!accessToken) return false;
  return !isTokenExpired(accessToken);
});
