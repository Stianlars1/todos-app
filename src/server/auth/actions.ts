"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { redirect, RedirectType } from "next/navigation";

import { routing } from "@/i18n/routing";
import {
  type AuthAlert,
  type AuthFormState,
  fieldErrorsOf,
  recaptchaField,
  type SignInField,
  signInSchema,
  type SignUpField,
  signUpSchema,
} from "@/lib/auth-forms";

import { type Session, signIn, signUp } from "../api/auth";
import { isApiError } from "../api/errors";
import { verifyRecaptcha } from "../recaptcha/verify";
import { writeSessionCookies } from "../session/cookies";
import { safeNext } from "../session/safe-next";

// Anyone can call these with anything, with or without the forms. The password
// arrives in a FormData and not as an argument of its own: `next dev` prints the
// arguments of an action, and prints a FormData as {}.

function textIn(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}

/** The alert for a failed call, or the error again when it is not the API's. */
function alertFor(error: unknown): AuthAlert {
  if (!isApiError(error)) throw error;
  const { kind, status, serverMessage } = error;
  // The API writes in one language, so its words are shown only where we have
  // none of our own: about a field that it does not accept.
  if (kind === "validation" && serverMessage) {
    return { kind: "message", text: serverMessage };
  }
  // A wrong password or a taken e-mail, however the API says so. "refused" is
  // every other 4xx too: a 429 or a 405 says nothing about those.
  if (
    kind === "unauthorized" ||
    kind === "validation" ||
    kind === "conflict" ||
    (kind === "refused" && status === 403)
  ) {
    return { kind: "refused" };
  }
  // The error names the kind, the status and the network fault, not the request.
  console.error("Signing in or up failed.", error);
  return { kind: "unavailable" };
}

/** Never returns: it ends in a redirect, so not inside a `try`. */
async function enterApp(session: Session, data: FormData): Promise<never> {
  writeSessionCookies(await cookies(), session);
  const locale = data.get("locale");
  const home = `/${hasLocale(routing.locales, locale) ? locale : routing.defaultLocale}`;
  // `next` already has its locale, so this is Next's own redirect. Replace: the
  // back button should not lead to a form that has done its work.
  redirect(safeNext(data.get("next")) ?? home, RedirectType.replace);
}

export async function signInAction(
  _previous: AuthFormState<SignInField>,
  data: FormData,
): Promise<AuthFormState<SignInField>> {
  const email = textIn(data, "email");
  const values = { email };

  const parsed = signInSchema.safeParse({
    email,
    password: textIn(data, "password"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  let session: Session;
  try {
    session = await signIn(parsed.data);
  } catch (error) {
    return { alert: alertFor(error), values };
  }
  return enterApp(session, data);
}

export async function signUpAction(
  _previous: AuthFormState<SignUpField>,
  data: FormData,
): Promise<AuthFormState<SignUpField>> {
  const values = {
    firstName: textIn(data, "firstName"),
    lastName: textIn(data, "lastName"),
    email: textIn(data, "email"),
  };

  const parsed = signUpSchema.safeParse({
    ...values,
    password: textIn(data, "password"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error), values };
  }

  const check = await verifyRecaptcha(data.get(recaptchaField));
  if (check !== "passed") {
    return {
      alert: { kind: check === "refused" ? "robot" : "unavailable" },
      values,
    };
  }

  let session: Session;
  try {
    session = await signUp(parsed.data);
  } catch (error) {
    return { alert: alertFor(error), values };
  }
  return enterApp(session, data);
}
