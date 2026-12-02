import { z } from "zod";

// Names and e-mail are trimmed before they are checked, so "  " is not a name.
// The sign-up password is not trimmed: sign-in sends it as typed, and a
// password stored without its spaces would lock the user out.
export const SignupFormSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, { message: "First name must be at least 2 characters long." }),
  lastName: z
    .string()
    .trim()
    .min(2, { message: "Last name must be at least 2 characters long." }),
  email: z.string().trim().email({ message: "Please enter a valid email." }),
  password: z
    .string()
    .min(8, { message: "Be at least 8 characters long" })
    .regex(/[a-zA-Z]/, { message: "Contain at least one letter." })
    .regex(/[0-9]/, { message: "Contain at least one number." }),
});

export const LoginFormSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }).trim(),
  password: z.string(),
});

export const UpdatePasswordSchema = z.object({
  password: z
    .string()
    .min(8, { message: "Be at least 8 characters long" })
    .regex(/[a-zA-Z]/, { message: "Contain at least one letter." })
    .regex(/[0-9]/, { message: "Contain at least one number." })
    .trim(),
});
