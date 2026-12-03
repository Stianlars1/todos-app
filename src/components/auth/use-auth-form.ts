"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type FormEvent,
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useRef,
} from "react";

import type { AuthAction, AuthFormState } from "@/lib/auth-forms";

type Options = {
  /** Runs before the form is sent, and may add to what is sent. */
  prepare?: (data: FormData) => Promise<void>;
};

/**
 * Sends a form to its server action, in two ways.
 *
 * - `formAction` goes on the <form>. The browser posts to it by itself when the
 *   page has no JavaScript or is not hydrated yet, so a password never ends up
 *   in the address. The answer is then a new page, which starts with it.
 * - `submitWith` makes the submit handler, which takes over after that. Nothing
 *   typed is lost, and a call that fails on its way gives an alert and not
 *   Next's error page.
 */
export function useAuthForm<Field extends string>(
  action: AuthAction<Field>,
  { prepare }: Options = {},
) {
  const initial: AuthFormState<Field> = {};
  const [posted, formAction] = useActionState<AuthFormState<Field>, FormData>(
    action,
    // A type that React puts between the two, and that does nothing to this one.
    initial as Awaited<AuthFormState<Field>>,
  );
  const [state, send, pending] = useActionState<AuthFormState<Field>, FormData>(
    async (previous, data) => {
      try {
        await prepare?.(data);
        return await action(previous, data);
      } catch (error) {
        // The redirect after a success arrives as an error.
        unstable_rethrow(error);
        return { alert: { kind: "unavailable" } };
      }
    },
    posted as Awaited<AuthFormState<Field>>,
  );

  // `pending` is only true after a render: a second Enter can come before it.
  const busy = useRef(false);
  useEffect(() => {
    if (!pending) busy.current = false;
  }, [pending]);

  type Validate = (onValid: () => void) => () => Promise<void>;
  /** `validate` is `handleSubmit` from React Hook Form. */
  const submitWith =
    (validate: Validate) =>
    async (event: FormEvent<HTMLFormElement>): Promise<void> => {
      event.preventDefault();
      if (busy.current || pending) return;
      busy.current = true;
      const data = new FormData(event.currentTarget);
      let sent = false;
      await validate(() => {
        sent = true;
        startTransition(() => send(data));
      })();
      if (!sent) busy.current = false;
    };

  // For someone who does not see the alert, or has it above the window's edge on
  // a phone. `state` is a new object for every answer, also for the same alert.
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.alert) alertRef.current?.focus();
  }, [state]);

  // React Hook Form shows these and moves the focus to the first one. It looks
  // at the object's identity, so it must be the same until the next answer.
  const errors = useMemo(() => {
    if (!state.fieldErrors) return undefined;
    const entries = Object.entries(state.fieldErrors) as [Field, string][];
    return Object.fromEntries(
      entries.map(([field, message]) => [field, { type: "server", message }]),
    ) as Record<Field, { type: string; message: string }>;
  }, [state]);

  return {
    formAction,
    submitWith,
    pending,
    /** Gone while the form is being sent, so the same alert is announced again. */
    alert: pending ? undefined : state.alert,
    alertRef,
    errors,
    /** What was typed before the page was loaded anew. */
    values: posted.values,
  };
}
