import "server-only";

import { refreshTokens, type SessionTokens } from "../api/auth";
import { type ApiErrorKind, isApiError } from "../api/errors";

// The API revokes a refresh token the moment it is used, and a browser sends
// several requests at a time. So within one server instance a token is used
// once, and whoever else comes with it gets the same answer (during a flood it
// can be used twice, see `refreshOnce`). Two instances can still use the same
// token; the loser is told "rejected" (see gate.ts).

export type RefreshResult =
  | { status: "refreshed"; tokens: SessionTokens }
  /** The API does not accept the token: it will not work later either. */
  | { status: "rejected" }
  /** Nothing is known about the token: the API gave no usable answer. */
  | { status: "unavailable"; reason: ApiErrorKind };

/** How long a new pair is handed to late requests with the old token. */
export const keptForMs = 15_000;
/** The most entries in each of the two maps below. */
export const maxRemembered = 1_000;
/** A browser drops a cookie above 4096 bytes, so no real token is longer. */
const maxTokenLength = 4_096;

// Only a token the API accepted gets into `kept`, so made-up tokens cannot push
// out a pair that someone still needs.
const inFlight = new Map<string, Promise<RefreshResult>>();
const kept = new Map<string, { result: RefreshResult; until: number }>();

function forgetOld() {
  // A Map keeps the order of insertion, so the oldest come first.
  for (const [token, { until }] of kept) {
    if (until > Date.now() && kept.size <= maxRemembered) return;
    kept.delete(token);
  }
}

function keptResult(refreshToken: string): RefreshResult | undefined {
  forgetOld();
  return kept.get(refreshToken)?.result;
}

async function refresh(refreshToken: string): Promise<RefreshResult> {
  try {
    const tokens = await refreshTokens(refreshToken);
    const result: RefreshResult = { status: "refreshed", tokens };
    kept.set(refreshToken, { result, until: Date.now() + keptForMs });
    forgetOld();
    return result;
  } catch (error) {
    if (!isApiError(error)) throw error;
    if (error.status !== 401 && error.status !== 403) {
      return { status: "unavailable", reason: error.kind };
    }
    // Refused, perhaps because a call beside this one just used the token.
    return keptResult(refreshToken) ?? { status: "rejected" };
  }
}

/** Trades a refresh token for a new pair, once, however many ask for it. */
export function refreshOnce(refreshToken: string): Promise<RefreshResult> {
  if (refreshToken.length > maxTokenLength) {
    return Promise.resolve({ status: "rejected" });
  }
  const known = keptResult(refreshToken);
  if (known) return Promise.resolve(known);
  const running = inFlight.get(refreshToken);
  if (running) return running;

  // So many at once is a flood of made-up tokens. A real one still gets its
  // answer, but two requests with it make two calls. The one the API refuses
  // takes the other's pair from `kept`, and is told "rejected" only when its
  // refusal arrives before that pair does.
  if (inFlight.size >= maxRemembered) return refresh(refreshToken);

  const started = refresh(refreshToken).finally(() => {
    inFlight.delete(refreshToken);
  });
  inFlight.set(refreshToken, started);
  return started;
}
