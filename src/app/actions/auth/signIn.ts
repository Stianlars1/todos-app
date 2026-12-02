"use server";

import {LoginFormSchema} from "@/app/lib/auth/definitions";
import {API_AUTH_SIGN_IN_URL, ROUTE_ROOT} from "@/utils/urls";
import {redirect} from "next/navigation";
import {createSession} from "@/lib/session";
import {AuthResponse} from "@/types/auth";

import {APPLICATION_JSON_V1, HTTP_REQUEST} from "@/utils/fetch/fetch";
import {AuthActionResponse} from "@/types/signIn";

export async function signIn(
  _prevState: AuthActionResponse | null,
  formData: FormData,
): Promise<AuthActionResponse> {
  try {
    // Validate form data
    const validatedFields = LoginFormSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    if (!validatedFields.success) {
      return {
        success: false,
        error: {
          type: "validation",
          message: "Please check your input and try again.",
          fields: validatedFields.error.flatten().fieldErrors,
        },
      };
    }

    // Attempt authentication
    const authResult = await attemptAuthentication(validatedFields.data);

    if (!authResult.success) {
      return authResult;
    }

    // Success - determine redirect location
    const userLanguagePreference = authResult.data?.locale;
    const redirectUrl = userLanguagePreference
      ? `${ROUTE_ROOT}${userLanguagePreference}`
      : ROUTE_ROOT;

    // Redirect on success
    redirect(redirectUrl);
  } catch (error) {
    console.error("Unexpected error during sign in:", error);
    return {
      success: false,
      error: {
        type: "server",
        message: "An unexpected error occurred. Please try again.",
      },
    };
  }
}

async function attemptAuthentication(credentials: {
  email: string;
  password: string;
}): Promise<AuthActionResponse> {
  try {
    const response = await fetch(API_AUTH_SIGN_IN_URL, {
      method: HTTP_REQUEST.POST,
      headers: {
        ...APPLICATION_JSON_V1,
        Accept: "application/json",
        // Browser-like UA helps get through Cloudflare's bot challenge when the
        // origin IP (your dev machine behind a VPN) is in a flagged range.
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
      },
      body: JSON.stringify(credentials),
    });

<<<<<<< Updated upstream
    console.log("Authentication response status:", response);
=======
    // Guard against HTML responses before calling .json(). Under a VPN, the
    // fetch may get a Cloudflare challenge page, a captive portal, or a WAF
    // block page instead of the API's JSON — those all start with "<!DOCTYPE".
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      const preview = (await response.text()).slice(0, 200);
      console.error("Non-JSON auth response:", {
        status: response.status,
        contentType,
        preview,
      });
      return {
        success: false,
        error: {
          type: "network",
          message:
            "Could not reach the authentication server. If you're on a VPN, try turning it off — this response looks like a CDN or captive-portal page, not the API.",
        },
      };
    }

>>>>>>> Stashed changes
    const data: AuthResponse = await response.json();
    console.log("Authentication response data:", data);

    if (!response.ok) {
      const isAuthError = response.status === 401 || response.status === 403;
      return {
        success: false,
        error: {
          type: isAuthError ? "authentication" : "server",
          message: isAuthError
            ? "Invalid email or password. Please try again."
            : "Server error. Please try again later.",
        },
      };
    }

    if (!data.user || !data.accessToken) {
      return {
        success: false,
        error: {
          type: "server",
          message: "Authentication data is incomplete. Please try again.",
        },
      };
    }

    await createSession(data.accessToken, data.refreshToken, data.user);

    return { success: true, data: data.user };
  } catch (error) {
    console.error("Network error during authentication:", error);
    return {
      success: false,
      error: {
        type: "network",
        message: "Network error. Please check your connection and try again.",
      },
    };
  }
}
