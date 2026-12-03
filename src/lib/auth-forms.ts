import { z } from "zod";

// What the sign-in and sign-up forms send, checked in the browser and again in
// the server action. The messages are keys: the page has the texts, in the
// visitor's language.

export type FieldErrorCode =
  | "firstNameRequired"
  | "lastNameRequired"
  | "nameTooLong"
  | "nameHasBrackets"
  | "emailInvalid"
  | "passwordRequired"
  | "passwordTooShort"
  | "passwordTooSimple"
  | "passwordTooLong";

// Gives the compiler the list of keys to check each message against.
const code = (value: FieldErrorCode) => value;

// The API stores at most 255 characters in each and refuses more without saying
// why. No e-mail address is longer than 254.
const maxNameLength = 255;
const maxEmailLength = 254;

const minPasswordLength = 8;
// The API hashes passwords with bcrypt, which reads 72 bytes and ignores the
// rest: two long passwords that begin alike would be the same password.
const maxPasswordBytes = 72;

// The spaces go first: `z.email()` alone would refuse an address with one.
const email = z
  .string()
  .trim()
  .pipe(
    z.email(code("emailInvalid")).max(maxEmailLength, code("emailInvalid")),
  );

// No < or >: the API's mails do not escape names yet.
const name = (required: FieldErrorCode) =>
  z
    .string()
    .trim()
    .min(1, required)
    .max(maxNameLength, code("nameTooLong"))
    .regex(/^[^<>]*$/, code("nameHasBrackets"));

export const signInSchema = z.object({
  email,
  // Accounts made in the old app can have any password, so only an empty one is
  // wrong here. A password is never trimmed: a space can be part of it.
  password: z.string().min(1, code("passwordRequired")),
});

export const signUpSchema = z.object({
  firstName: name("firstNameRequired"),
  lastName: name("lastNameRequired"),
  email,
  // Letters and digits of any alphabet, and characters as people count them
  // (an emoji is one). The first broken rule is the one that is shown.
  password: z
    .string()
    .refine((value) => [...value].length >= minPasswordLength, {
      error: code("passwordTooShort"),
    })
    .refine((value) => /\p{L}/u.test(value) && /\p{Nd}/u.test(value), {
      error: code("passwordTooSimple"),
    })
    .refine(
      (value) => new TextEncoder().encode(value).length <= maxPasswordBytes,
      { error: code("passwordTooLong") },
    ),
});

export type SignInField = keyof z.input<typeof signInSchema>;
export type SignUpField = keyof z.input<typeof signUpSchema>;

export type AuthAlert =
  /** The API said no: a wrong password, or an e-mail that is taken. */
  | { kind: "refused" }
  /** The API does not accept a field, and says why in its own words. */
  | { kind: "message"; text: string }
  /** The reCAPTCHA check did not pass, or never ran. */
  | { kind: "robot" }
  /** The fault is ours: no answer, a wrong answer or a missing setting. */
  | { kind: "unavailable" }
  /** The app was deployed after the page was loaded. The action never ran. */
  | { kind: "outdated" };

/**
 * What an action answers. It is sent to the browser, so it never holds a
 * password or a token.
 */
export type AuthFormState<Field extends string> = {
  /**
   * The visitor is signed in, and this is the page to load: a path in this app.
   * Only for a form that says it is sent by a script (`scriptField`).
   */
  goTo?: string;
  alert?: AuthAlert;
  fieldErrors?: Partial<Record<Field, FieldErrorCode>>;
  /** What was typed, for a page that is loaded anew (without JavaScript). */
  values?: Partial<Record<Exclude<Field, "password">, string>>;
};

export type AuthAction<Field extends string> = (
  previous: AuthFormState<Field>,
  data: FormData,
) => Promise<AuthFormState<Field>>;

/** The first broken rule of each field. */
export function fieldErrorsOf<Field extends string>(
  error: z.ZodError<Record<Field, string>>,
): Partial<Record<Field, FieldErrorCode>> {
  const errors: Partial<Record<Field, FieldErrorCode>> = {};
  for (const { path, message } of error.issues) {
    const field = path[0] as Field;
    errors[field] ??= message as FieldErrorCode;
  }
  return errors;
}

/**
 * In a form that is sent by a script and not by the browser itself. The answer
 * to a success is then `goTo`, and otherwise a redirect.
 */
export const scriptField = "fromScript";

// Both sides of the reCAPTCHA check on sign-up must agree on these.
export const recaptchaAction = "signup";
export const recaptchaField = "recaptchaToken";
