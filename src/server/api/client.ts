import "server-only";

import type { z } from "zod";

import { ApiError, type ApiErrorKind } from "./errors";

// The only place in the app that calls the TaskBuddy API. It imports nothing
// from Next, so the proxy can use it as well as Server Components and actions.

const timeoutMs = 10_000;
const maxServerMessageLength = 300;

type ApiRequest<Schema extends z.ZodType> = {
  /** Path on the API, starting with a slash: "/api/auth/sign-in". */
  path: `/${string}`;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  /** Access token, sent as a Bearer token. */
  token?: string;
  /** The shape a 2xx answer must have. */
  schema: Schema;
};

/** The API's address for this deployment, or a typed error when it has none. */
export function apiBaseUrl(): URL {
  const value = process.env.API_BASE_URL;
  if (!value) throw new ApiError("not_configured");
  let url: URL;
  try {
    url = new URL(value.endsWith("/") ? value : `${value}/`);
  } catch (cause) {
    throw new ApiError("not_configured", { cause });
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ApiError("not_configured");
  }
  return url;
}

function kindOf(status: number): ApiErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 400 || status === 422) return "validation";
  if (status >= 500) return "server";
  return "refused";
}

/**
 * The API's own words for an error, when it sent any. The format is being
 * changed on the API side, so several shapes are accepted and none is required.
 */
async function serverMessageOf(
  response: Response,
): Promise<string | undefined> {
  let text: string;
  try {
    text = (await response.text()).trim();
  } catch {
    return undefined;
  }
  if (!text) return undefined;

  let message: unknown = text;
  if ((response.headers.get("content-type") ?? "").includes("json")) {
    try {
      const body: unknown = JSON.parse(text);
      message =
        typeof body === "object" && body !== null
          ? ((body as Record<string, unknown>).message ??
            (body as Record<string, unknown>).error)
          : undefined;
    } catch {
      return undefined;
    }
  } else if (text.startsWith("<")) {
    // An HTML error page from a gateway is not a message for people.
    return undefined;
  }
  if (typeof message !== "string" || !message.trim()) return undefined;
  return message.trim().slice(0, maxServerMessageLength);
}

export async function apiRequest<Schema extends z.ZodType>({
  path,
  method = "GET",
  body,
  token,
  schema,
}: ApiRequest<Schema>): Promise<z.output<Schema>> {
  const url = new URL(path.slice(1), apiBaseUrl());

  const headers = new Headers({ accept: "application/json" });
  if (body !== undefined) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    throw new ApiError("network", { cause });
  }

  if (!response.ok) {
    throw new ApiError(kindOf(response.status), {
      status: response.status,
      serverMessage: await serverMessageOf(response),
    });
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch (cause) {
    throw new ApiError("invalid_response", { status: response.status, cause });
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    // The zod error names paths and types, not values.
    throw new ApiError("invalid_response", {
      status: response.status,
      cause: parsed.error,
    });
  }
  return parsed.data;
}
