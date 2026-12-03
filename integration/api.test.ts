import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";

import { beforeAll, describe, expect, it } from "vitest";

import { refreshTokens, signIn, signUp } from "@/server/api/auth";
import { apiBaseUrl } from "@/server/api/client";
import { getBasicUser } from "@/server/api/user";
import { writeSessionCookies } from "@/server/session/cookies";
import { refreshOnce } from "@/server/session/refresh";

// Made up for this run, and worth nothing outside a local database.
const account = {
  email: `integration-${randomUUID()}@example.test`,
  password: randomUUID(),
  firstName: "Integration",
  lastName: "Test",
};

beforeAll(async () => {
  // The test creates an account, so never anywhere but on this machine.
  const { hostname } = apiBaseUrl();
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
    throw new Error("The integration test only runs against a local API.");
  }
  await signUp(account);
});

describe("the API and the app agree", () => {
  it("on signing in and reading the user", async () => {
    const session = await signIn(account);
    expect(session.user.email).toBe(account.email);
    expect(await getBasicUser(session.accessToken)).toMatchObject({
      id: session.user.id,
      email: account.email,
      firstName: account.firstName,
      lastName: account.lastName,
    });
  });

  it("on refusing a wrong password and a taken e-mail", async () => {
    await expect(
      signIn({ ...account, password: randomUUID() }),
    ).rejects.toMatchObject({ kind: "refused", status: 403 });
    await expect(signUp(account)).rejects.toMatchObject({
      kind: "refused",
      status: 403,
    });
  });

  it("on refusing a made-up access token", async () => {
    await expect(getBasicUser("made.up.token")).rejects.toMatchObject({
      kind: "unauthorized",
    });
  });

  it("on a refresh token working once", async () => {
    const { refreshToken } = await signIn(account);
    // The API's tokens carry whole seconds and nothing random: one made in the
    // same second is the same text, and then the "old" one is still good.
    await setTimeout(1_100);
    const renewed = await refreshTokens(refreshToken);
    expect(renewed.refreshToken).not.toBe(refreshToken);
    expect(await getBasicUser(renewed.accessToken)).toMatchObject({
      email: account.email,
    });
    await expect(refreshTokens(refreshToken)).rejects.toMatchObject({
      status: 403,
    });
  });

  it("on parallel requests with one refresh token", async () => {
    const { refreshToken } = await signIn(account);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => refreshOnce(refreshToken)),
    );
    results.push(await refreshOnce(refreshToken));
    expect(results[0]).toMatchObject({ status: "refreshed" });
    for (const result of results) expect(result).toEqual(results[0]);
  });

  it("on how long the tokens last", async () => {
    const maxAges: number[] = [];
    writeSessionCookies(
      { set: (_name, _value, options) => maxAges.push(options.maxAge) },
      await signIn(account),
    );
    const [access = 0, refresh = 0] = maxAges;
    // An hour less the minute of margin, and 30 days. The fallbacks, used when
    // the tokens cannot be read, are 5 minutes and exactly 30 days.
    expect(access).toBeGreaterThan(50 * 60);
    expect(access).toBeLessThanOrEqual(59 * 60);
    expect(refresh).toBeGreaterThan(29 * 24 * 60 * 60);
    expect(refresh).toBeLessThanOrEqual(30 * 24 * 60 * 60);
  });
});
