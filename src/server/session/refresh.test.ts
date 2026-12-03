// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { refreshTokens, type SessionTokens } from "../api/auth";
import { ApiError } from "../api/errors";
import { keptForMs, maxRemembered, refreshOnce } from "./refresh";

vi.mock("../api/auth", () => ({ refreshTokens: vi.fn() }));
const api = vi.mocked(refreshTokens);

// The memory under test lives as long as the module, so every test uses its
// own tokens.
let counter = 0;
const newToken = () => `refresh-${++counter}`;

function pair(name: string): SessionTokens {
  return { accessToken: `access-${name}`, refreshToken: `refresh-${name}` };
}

beforeEach(() => {
  vi.useFakeTimers();
  // Past everything an earlier test left behind.
  vi.advanceTimersByTime(keptForMs * 100);
  api.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("one call per token", () => {
  it("shares one call between parallel requests", async () => {
    const token = newToken();
    api.mockResolvedValue(pair("new"));
    const results = await Promise.all(
      Array.from({ length: 20 }, () => refreshOnce(token)),
    );
    expect(api).toHaveBeenCalledTimes(1);
    expect(api).toHaveBeenCalledWith(token);
    for (const result of results) {
      expect(result).toEqual({ status: "refreshed", tokens: pair("new") });
    }
  });

  it("does not mix up two tokens", async () => {
    const [first, second] = [newToken(), newToken()];
    api.mockImplementation(async (token) => pair(`for-${token}`));
    const results = await Promise.all([
      refreshOnce(first),
      refreshOnce(second),
    ]);
    expect(results).toEqual([
      { status: "refreshed", tokens: pair(`for-${first}`) },
      { status: "refreshed", tokens: pair(`for-${second}`) },
    ]);
  });

  it("gives a late request with the old token the same new pair", async () => {
    const token = newToken();
    api.mockResolvedValueOnce(pair("new"));
    api.mockRejectedValue(new ApiError("refused", { status: 403 }));
    await refreshOnce(token);
    vi.advanceTimersByTime(keptForMs - 1);
    expect(await refreshOnce(token)).toEqual({
      status: "refreshed",
      tokens: pair("new"),
    });
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("forgets the pair after about 15 seconds", async () => {
    expect(keptForMs).toBe(15_000);
    const token = newToken();
    api.mockResolvedValueOnce(pair("new"));
    api.mockRejectedValue(new ApiError("refused", { status: 403 }));
    await refreshOnce(token);
    vi.advanceTimersByTime(keptForMs);
    expect(await refreshOnce(token)).toEqual({ status: "rejected" });
    expect(api).toHaveBeenCalledTimes(2);
  });
});

describe("failures", () => {
  it.each([
    ["unauthorized", 401],
    ["refused", 403],
  ] as const)("is rejected on %s (HTTP %i)", async (kind, status) => {
    api.mockRejectedValue(new ApiError(kind, { status }));
    expect(await refreshOnce(newToken())).toEqual({ status: "rejected" });
  });

  it.each([
    ["network", undefined],
    ["server", 503],
    ["not_configured", undefined],
    ["invalid_response", 200],
    // Too many requests says nothing about the token.
    ["refused", 429],
    ["not_found", 404],
  ] as const)(
    "is unavailable on %s (HTTP %s), and the next request tries again",
    async (kind, status) => {
      const token = newToken();
      api.mockRejectedValueOnce(new ApiError(kind, { status }));
      api.mockResolvedValueOnce(pair("new"));
      expect(await refreshOnce(token)).toEqual({
        status: "unavailable",
        reason: kind,
      });
      expect(await refreshOnce(token)).toEqual({
        status: "refreshed",
        tokens: pair("new"),
      });
    },
  );

  it("lets an unexpected error through and does not remember it", async () => {
    const token = newToken();
    api.mockRejectedValueOnce(new TypeError("a bug"));
    api.mockResolvedValueOnce(pair("new"));
    await expect(refreshOnce(token)).rejects.toThrow("a bug");
    expect(await refreshOnce(token)).toMatchObject({ status: "refreshed" });
  });
});

describe("the same token twice while too many calls are running", () => {
  /** Fills the memory of running calls; the API answers none until told to. */
  function flood() {
    const waiting: (() => void)[] = [];
    const refused = () => new ApiError("refused", { status: 403 });
    api.mockImplementation(
      () => new Promise((_, reject) => waiting.push(() => reject(refused()))),
    );
    const calls = Array.from({ length: maxRemembered }, () =>
      refreshOnce(newToken()),
    );
    return async () => {
      for (const refuse of waiting) refuse();
      await Promise.all(calls);
    };
  }

  it("gives the one the API refused the pair that the other one got", async () => {
    const endFlood = flood();
    const token = newToken();
    api.mockResolvedValueOnce(pair("new"));
    api.mockRejectedValueOnce(new ApiError("refused", { status: 403 }));
    const results = await Promise.all([refreshOnce(token), refreshOnce(token)]);
    expect(api).toHaveBeenCalledTimes(maxRemembered + 2);
    expect(results).toEqual([
      { status: "refreshed", tokens: pair("new") },
      { status: "refreshed", tokens: pair("new") },
    ]);
    await endFlood();
  });

  it("does not use a pair that is too old by then", async () => {
    const endFlood = flood();
    const token = newToken();
    let refuse = () => {};
    api.mockResolvedValueOnce(pair("new"));
    api.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          refuse = () => reject(new ApiError("refused", { status: 403 }));
        }),
    );
    const [winner, loser] = [refreshOnce(token), refreshOnce(token)];
    expect(await winner).toMatchObject({ status: "refreshed" });
    vi.advanceTimersByTime(keptForMs);
    refuse();
    expect(await loser).toEqual({ status: "rejected" });
    await endFlood();
  });
});

describe("memory", () => {
  it("refuses a token no browser cookie can hold, without a call", async () => {
    expect(await refreshOnce("x".repeat(4097))).toEqual({ status: "rejected" });
    expect(api).not.toHaveBeenCalled();
  });

  it("drops the oldest pair when too many are kept", async () => {
    api.mockImplementation(async (token) => pair(token));
    const tokens = Array.from({ length: maxRemembered + 1 }, newToken);
    for (const token of tokens) await refreshOnce(token);
    api.mockClear();

    await refreshOnce(tokens[maxRemembered]!);
    await refreshOnce(tokens[1]!);
    expect(api).not.toHaveBeenCalled();
    await refreshOnce(tokens[0]!);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("does not let refused tokens push out a kept pair", async () => {
    const token = newToken();
    api.mockResolvedValueOnce(pair("new"));
    await refreshOnce(token);
    api.mockRejectedValue(new ApiError("refused", { status: 403 }));
    await Promise.all(
      Array.from({ length: maxRemembered * 2 }, () => refreshOnce(newToken())),
    );
    expect(await refreshOnce(token)).toMatchObject({ status: "refreshed" });
  });

  it("remembers a limited number of calls that have not answered", async () => {
    let refuseAll = () => {};
    const gate = new Promise<void>((resolve) => {
      refuseAll = resolve;
    });
    api.mockImplementation(async () => {
      await gate;
      throw new ApiError("refused", { status: 403 });
    });
    const flood = Array.from({ length: maxRemembered }, () =>
      refreshOnce(newToken()),
    );
    // Full: this one is still answered, but not remembered, so not shared.
    const late = newToken();
    flood.push(refreshOnce(late), refreshOnce(late));
    expect(api).toHaveBeenCalledTimes(maxRemembered + 2);

    refuseAll();
    expect(await Promise.all(flood)).toEqual(
      flood.map(() => ({ status: "rejected" })),
    );

    // Emptied again: the next token is shared as usual.
    api.mockClear();
    const next = newToken();
    await Promise.all([refreshOnce(next), refreshOnce(next)]);
    expect(api).toHaveBeenCalledTimes(1);
  });
});
