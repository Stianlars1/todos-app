/**
 * A token shaped like the API's JWTs, with the given claims. It is put together
 * at run time: a JWT written out in a file is what the secret scan looks for.
 */
export function fakeJwt(claims: Record<string, unknown>): string {
  const encode = (part: unknown) =>
    Buffer.from(JSON.stringify(part)).toString("base64url");
  return `${encode({ alg: "none" })}.${encode(claims)}.signature`;
}
