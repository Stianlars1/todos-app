"use server";
import { redirect } from "next/navigation";
import { createSession } from "@/lib/session";
import { API_AUTH_SIGN_UP_URL, ROUTE_ROOT } from "@/utils/urls";
import { parseSignupForm, registerUser } from "./signUpLogic.ts";

const verifyRecaptcha = async (token: string) => {
  // RECAPTCHA_SECRET_KEY is the name to use. The old NEXT_PUBLIC_ name is read
  // as a fallback until the key has been rotated; remove it after that.
  const secretKey =
    process.env.RECAPTCHA_SECRET_KEY ||
    process.env.NEXT_PUBLIC_RECAPTCHA_SECRET_KEY;

  const verificationUrl = `https://www.google.com/recaptcha/api/siteverify?secret=${secretKey}&response=${token}`;

  const response = await fetch(verificationUrl, {
    method: "POST",
  });

  return await response.json();
};

export async function signUp(prevState: unknown, formData: FormData) {
  // 1. Verify reCAPTCHA
  const recaptchaToken = formData.get("recaptcha") as string;
  const tokenVerification = await verifyRecaptcha(recaptchaToken);

  if (!tokenVerification.success || tokenVerification.score < 0.5) {
    return { errorMessage: "Recaptcha verification failed", errors: null };
  }

  // 2. Validate the form
  const validationResult = parseSignupForm(formData);

  if (!validationResult.success) {
    return {
      errorMessage: null,
      errors: validationResult.error.flatten().fieldErrors,
    };
  }

  // 3. Register with the API
  const result = await registerUser(
    API_AUTH_SIGN_UP_URL,
    validationResult.data,
  );

  if (!result.ok) {
    return { errorMessage: result.message, errors: null };
  }

  // 4. The API returns a session for the new user: sign them in and open the app.
  //    redirect() works by throwing, so it stays outside any try/catch.
  await createSession(
    result.data.accessToken,
    result.data.refreshToken,
    result.data.user,
  );

  redirect(ROUTE_ROOT);
}
