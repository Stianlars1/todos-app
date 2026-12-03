"use client";

import { unstable_isUnrecognizedActionError } from "next/navigation";
import {
  type FormEvent,
  useActionState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  type AuthAction,
  type AuthFormState,
  scriptField,
} from "@/lib/auth-forms";

type Options = {
  /**
   * Runs before the form is sent, and may add to what is sent. When the visitor
   * leaves while it runs, the form is not sent.
   */
  prepare?: (data: FormData) => Promise<void>;
};

/**
 * Loads a page of this app as a new document, wherever the visitor is by now.
 * From the form itself it takes the form's place: the back button should not
 * lead to a form that has done its work.
 */
function openDocument(path: string, { leaveNoForm }: { leaveNoForm: boolean }) {
  const { location } = window;
  const target = new URL(path, location.href);
  // To a fragment of the page they are on, the browser only scrolls.
  const onlyScrolls =
    target.hash !== "" &&
    target.pathname === location.pathname &&
    target.search === location.search;
  if (leaveNoForm) location.replace(path);
  else location.assign(path);
  if (onlyScrolls) location.reload();
}

/**
 * Sends a form to its server action, in two ways.
 *
 * - `formAction` goes on the <form>. The browser posts to it by itself when the
 *   page has no JavaScript or is not hydrated yet, so a password never ends up
 *   in the address. The answer is then a new page, which starts with it.
 * - `submitWith` makes the submit handler, which takes over after that. Nothing
 *   typed is lost, and a call that fails on its way gives an alert and not
 *   Next's error page.
 *
 * The handler does not send inside a transition (`useActionState`, or an async
 * function in `startTransition`): React holds back every navigation until such
 * a one is done, so a click on a link would seem to do nothing. Next gives the
 * answer of an action to its caller also when the visitor has navigated
 * meanwhile, so it arrives here when the form is no longer shown.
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
  const [state, setState] = useState<AuthFormState<Field>>(posted);
  const [pending, setPending] = useState(false);

  // The clean-up also runs when the page is hidden, which is how Next keeps one
  // it navigates away from.
  const left = useRef(false);
  useLayoutEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  /** False when the visitor left meanwhile, or is on the way out. */
  async function getReady(data: FormData): Promise<boolean> {
    let leaving = false;
    const leave = () => {
      leaving = true;
    };
    // Comes with the click on a link that loads another document.
    window.addEventListener("beforeunload", leave);
    try {
      await prepare?.(data);
    } finally {
      window.removeEventListener("beforeunload", leave);
    }
    return !leaving && !left.current;
  }

  /** The answer to show. None when there is nothing to show here any more. */
  async function send(
    data: FormData,
  ): Promise<AuthFormState<Field> | undefined> {
    try {
      if (!(await getReady(data))) return undefined;
      data.set(scriptField, "1");
      const answer = await action(state, data);
      if (answer.goTo === undefined) return answer;
      openDocument(answer.goTo, { leaveNoForm: !left.current });
      // Until it is there, the form goes on showing that it is working.
      return await new Promise<never>(() => {});
    } catch (error) {
      const kind = unstable_isUnrecognizedActionError(error)
        ? "outdated"
        : "unavailable";
      return { alert: { kind } };
    }
  }

  // `pending` is only true after a render: a second Enter can come before it.
  const busy = useRef(false);
  const submitted = useRef<FormData>(undefined);

  type Validate = (onValid: () => void) => () => Promise<void>;
  /** `validate` is `handleSubmit` from React Hook Form. */
  const submitWith =
    (validate: Validate) =>
    async (event: FormEvent<HTMLFormElement>): Promise<void> => {
      event.preventDefault();
      if (busy.current) return;
      busy.current = true;
      const data = new FormData(event.currentTarget);
      let valid = false;
      await validate(() => {
        valid = true;
      })();
      if (valid) {
        submitted.current = data;
        setPending(true);
        const answer = await send(data);
        if (answer) setState(answer);
        setPending(false);
      }
      busy.current = false;
    };

  // For someone who does not see the alert, or has it above the window's edge on
  // a phone. Not for someone who is typing again: the next keys would be lost.
  // `state` is a new object for every answer, also for the same alert.
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!state.alert) return;
    const { activeElement } = document;
    if (activeElement instanceof HTMLInputElement) {
      // A page that was loaded with the alert has sent nothing itself.
      const before =
        submitted.current?.get(activeElement.name) ??
        activeElement.defaultValue;
      if (activeElement.value !== before) return;
    }
    alertRef.current?.focus();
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
