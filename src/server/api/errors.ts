/**
 * Why a call to the API failed, in terms a page can act on.
 *
 * - `not_configured`: this deployment has no usable `API_BASE_URL`.
 * - `unauthorized`: the token was missing, expired or not accepted.
 * - `refused`: the API said no without saying why. Today that is an empty
 *   403 for wrong credentials, an e-mail that is taken and most other refusals.
 * - `invalid_response`: the API answered, but not in the shape this app expects.
 */
export type ApiErrorKind =
  | "not_configured"
  | "unauthorized"
  | "refused"
  | "not_found"
  | "conflict"
  | "validation"
  | "server"
  | "network"
  | "invalid_response";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  // Private, so that a log or `JSON.stringify` of the error leaves it out: what
  // the API writes is for the page that asked, and is not known beforehand.
  readonly #serverMessage: string | undefined;

  constructor(
    kind: ApiErrorKind,
    options: { status?: number; serverMessage?: string; cause?: unknown } = {},
  ) {
    // The message never holds a request or response body: they can carry
    // passwords and tokens. The same goes for `cause`, which a log prints too.
    super(
      options.status === undefined
        ? `API call failed: ${kind}`
        : `API call failed: ${kind} (HTTP ${options.status})`,
      { cause: options.cause },
    );
    this.name = "ApiError";
    this.kind = kind;
    this.status = options.status;
    this.#serverMessage = options.serverMessage;
  }

  /** A message the API wrote for people, when it sent one. */
  get serverMessage(): string | undefined {
    return this.#serverMessage;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
