// The parts of sign-up that do not need Next: reading the form, building the
// request the API expects, and turning its answer into a result.
// Kept free of "use server" and of path aliases at runtime so that
// signUpLogic.test.ts can load it with plain `node --test`.
import type { AuthResponse } from "@/types/auth";
import { SignupFormSchema } from "../../lib/auth/definitions.ts";

export type SignupFields = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
};

export type RegisterResult =
  | { ok: true; data: AuthResponse }
  | { ok: false; message: string };

export const REGISTRATION_FAILED_MESSAGE =
  "We could not create your account. If you already have an account with this email, sign in instead.";

export const REGISTRATION_NETWORK_MESSAGE =
  "We could not reach the server. Check your connection and try again.";

export function parseSignupForm(formData: FormData) {
  return SignupFormSchema.safeParse({
    firstName: formData.get("firstname"),
    lastName: formData.get("lastname"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
}

// The API rejects a sign-up without `username` and `displayName`, although it
// stores neither. They are derived here until the API stops asking for them.
export function buildRegisterRequest(user: SignupFields) {
  return {
    ...user,
    username: user.email,
    displayName: `${user.firstName} ${user.lastName}`,
  };
}

export async function registerUser(
  url: string,
  user: SignupFields,
  fetchImpl: typeof fetch = fetch,
): Promise<RegisterResult> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildRegisterRequest(user)),
    });
  } catch {
    return { ok: false, message: REGISTRATION_NETWORK_MESSAGE };
  }

  if (!response.ok) {
    // Only the status is logged: the body is empty and the request holds a password.
    console.error(
      "sign-up was refused by the API with status",
      response.status,
    );
    // A 5xx is the API or the proxy in front of it being down. Everything
    // else arrives as an empty 403, a taken email included, so the reason
    // cannot be told apart here.
    return {
      ok: false,
      message:
        response.status >= 500
          ? REGISTRATION_NETWORK_MESSAGE
          : REGISTRATION_FAILED_MESSAGE,
    };
  }

  try {
    const data = (await response.json()) as AuthResponse;
    if (!data?.accessToken || !data?.refreshToken || !data?.user) {
      return { ok: false, message: REGISTRATION_FAILED_MESSAGE };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, message: REGISTRATION_FAILED_MESSAGE };
  }
}
