"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useLayoutEffect } from "react";
import { useForm } from "react-hook-form";

import {
  type FieldErrorCode,
  recaptchaField,
  type SignUpField,
  signUpSchema,
} from "@/lib/auth-forms";
import { signUpAction } from "@/server/auth/actions";

import {
  type AlertTexts,
  FormAlert,
  ForgetWhenHidden,
  PlaceFields,
  SubmitButton,
  TextField,
} from "./form-parts";
import { loadRecaptcha, recaptchaToken } from "./recaptcha";
import { useAuthForm } from "./use-auth-form";

type SignUpFormProps = {
  /** Without a key there is no check in the browser, and no script from Google. */
  siteKey: string | undefined;
  texts: {
    firstName: string;
    firstNamePlaceholder: string;
    lastName: string;
    lastNamePlaceholder: string;
    email: string;
    emailPlaceholder: string;
    password: string;
    passwordPlaceholder: string;
    passwordHint: string;
    submit: string;
    submitting: string;
    errors: Record<Exclude<FieldErrorCode, "passwordRequired">, string>;
    alerts: AlertTexts;
  };
};

export function SignUpForm(props: SignUpFormProps) {
  useNewDocumentAfter();
  return (
    <ForgetWhenHidden>
      <Form {...props} />
    </ForgetWhenHidden>
  );
}

/** Loads the script with the page, and shows Google's badge only here. */
function useRecaptcha(siteKey: string | undefined) {
  useEffect(() => {
    if (!siteKey) return;
    // A failure is dealt with on submit, which tries again.
    loadRecaptcha(siteKey).catch(() => undefined);
    // The badge stays in the document when the page is left: see globals.css.
    const { dataset } = document.documentElement;
    dataset.recaptcha = "";
    return () => {
      delete dataset.recaptcha;
    };
  }, [siteKey]);
}

/** How long a page waits for the one that replaces it without taking input. */
const lockedForMs = 3_000;

/**
 * Back out of this page is a navigation inside the document, which would go on
 * with Google's script in it: see `AuthLink`. So the other page is loaded anew,
 * and until then nobody can type in it. Another language is still this page.
 *
 * The loading can be stopped, by Forward or by the visitor. Then the old
 * document is the one they have, and it must take input again.
 */
function useNewDocumentAfter() {
  // Runs when the page is hidden, before the other one is painted.
  useLayoutEffect(() => {
    document.body.inert = false;
    return () => {
      if (window.location.pathname.endsWith("/sign-up")) return;
      document.body.inert = true;
      window.setTimeout(() => {
        document.body.inert = false;
      }, lockedForMs);
      window.location.reload();
    };
  }, []);
}

function Form({ siteKey, texts }: SignUpFormProps) {
  useRecaptcha(siteKey);
  const { formAction, submitWith, pending, alert, alertRef, errors, values } =
    useAuthForm(signUpAction, {
      prepare: async (data) => {
        const token = siteKey && (await recaptchaToken(siteKey));
        if (token) data.set(recaptchaField, token);
      },
    });
  // No default values: see the sign-in form.
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(signUpSchema),
    errors,
  });
  const errorIn = (field: SignUpField) => {
    const code = formState.errors[field]?.message;
    return code && texts.errors[code as keyof typeof texts.errors];
  };

  return (
    <>
      {alert && <FormAlert ref={alertRef} alert={alert} texts={texts.alerts} />}
      <form
        action={formAction}
        onSubmit={submitWith(handleSubmit)}
        noValidate
        className="flex flex-col gap-4"
      >
        <PlaceFields />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            type="text"
            autoComplete="given-name"
            label={texts.firstName}
            placeholder={texts.firstNamePlaceholder}
            defaultValue={values?.firstName}
            error={errorIn("firstName")}
            {...register("firstName")}
          />
          <TextField
            type="text"
            autoComplete="family-name"
            label={texts.lastName}
            placeholder={texts.lastNamePlaceholder}
            defaultValue={values?.lastName}
            error={errorIn("lastName")}
            {...register("lastName")}
          />
        </div>
        <TextField
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          label={texts.email}
          placeholder={texts.emailPlaceholder}
          defaultValue={values?.email}
          error={errorIn("email")}
          {...register("email")}
        />
        <TextField
          type="password"
          autoComplete="new-password"
          label={texts.password}
          placeholder={texts.passwordPlaceholder}
          hint={texts.passwordHint}
          error={errorIn("password")}
          {...register("password")}
        />
        <SubmitButton
          pending={pending}
          label={texts.submit}
          pendingLabel={texts.submitting}
        />
      </form>
    </>
  );
}
