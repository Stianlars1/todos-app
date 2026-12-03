import "server-only";

import { z } from "zod";

import { apiRequest } from "./client";
import { ApiError, isApiError } from "./errors";

const basicUserSchema = z.object({
  id: z.number(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  profilePictureUrl: z.string().nullable(),
  locale: z.string().nullable(),
});

export type BasicUser = z.output<typeof basicUserSchema>;

/** The signed-in user. A token the API does not accept gives `unauthorized`. */
export async function getBasicUser(accessToken: string): Promise<BasicUser> {
  try {
    return await apiRequest({
      path: "/api/user/basic",
      token: accessToken,
      schema: basicUserSchema,
    });
  } catch (error) {
    // The API answers a bad token on this endpoint with an empty 403.
    if (isApiError(error) && error.kind === "refused" && error.status === 403) {
      throw new ApiError("unauthorized", { status: 403, cause: error });
    }
    throw error;
  }
}
