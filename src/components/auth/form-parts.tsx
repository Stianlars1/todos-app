"use client";

import { CircleAlert } from "lucide-react";
import { useLocale } from "next-intl";
import {
  type ComponentProps,
  Fragment,
  type ReactNode,
  type Ref,
  useId,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { flushSync } from "react-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { AuthAlert } from "@/lib/auth-forms";

import { NextField } from "./next-param";

export type AlertText = { title: string; description: string };

export type AlertTexts = {
  refused: AlertText;
  unavailable: AlertText;
  outdated: AlertText;
  /** Sign-up only: the other form has no check for robots. */
  robot?: AlertText;
  /** The line above the API's own words. */
  messageTitle: string;
};

/**
 * Starts over when the page is left. Next keeps a page it navigates away from in
 * the document, hidden, with everything in it: the password, and an alert that
 * would meet the visitor again on the way back. The browser does the same with a
 * whole document, for its back button.
 */
export function ForgetWhenHidden({ children }: { children: ReactNode }) {
  const [visit, setVisit] = useState(0);
  // The clean-up also runs when the page is hidden.
  useLayoutEffect(() => () => setVisit((count) => count + 1), []);
  useEffect(() => {
    // At once: a document that is put away runs nothing more.
    const startOver = () => flushSync(() => setVisit((count) => count + 1));
    window.addEventListener("pagehide", startOver);
    return () => window.removeEventListener("pagehide", startOver);
  }, []);
  return <Fragment key={visit}>{children}</Fragment>;
}

/** Where the visitor is, for the server action: it has no page around it. */
export function PlaceFields() {
  return (
    <>
      <input type="hidden" name="locale" value={useLocale()} />
      <NextField />
    </>
  );
}

export function FormAlert({
  alert,
  texts,
  ref,
}: {
  alert: AuthAlert;
  texts: AlertTexts;
  ref: Ref<HTMLDivElement>;
}) {
  const { title, description } =
    alert.kind === "message"
      ? { title: texts.messageTitle, description: alert.text }
      : (texts[alert.kind] ?? texts.unavailable);
  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      variant="destructive"
      className="gap-x-3 border-destructive/45 bg-[color-mix(in_srgb,var(--destructive)_9%,transparent)] px-3.5 py-3 leading-[1.45] outline-none focus-visible:ring-3 focus-visible:ring-destructive/18 has-[>svg]:gap-x-3 dark:bg-[color-mix(in_srgb,var(--destructive)_32%,transparent)]"
    >
      <CircleAlert aria-hidden="true" strokeWidth={1.75} />
      <AlertTitle className="font-semibold">{title}</AlertTitle>
      <AlertDescription className="text-pretty wrap-anywhere text-destructive">
        {description}
      </AlertDescription>
    </Alert>
  );
}

type TextFieldProps = ComponentProps<typeof Input> & {
  label: string;
  /** Shown below the field as long as there is no error. */
  hint?: string;
  error?: string;
};

export function TextField({ label, hint, error, ...input }: TextFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id} className="leading-[1.2]">
        {label}
      </Label>
      <Input
        id={id}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={(error ?? hint) ? messageId : undefined}
        // 16 px on a phone: Safari zooms in on a field with smaller text.
        className="h-11 rounded-md px-3 focus-visible:ring-ring/30 aria-invalid:ring-destructive/18 aria-invalid:focus-visible:ring-destructive/40 md:text-[0.9375rem] dark:bg-transparent dark:aria-invalid:border-destructive dark:aria-invalid:ring-destructive/18 dark:aria-invalid:focus-visible:ring-destructive/40"
        {...input}
      />
      {error ? (
        <p
          id={messageId}
          className="flex items-start gap-1.5 text-[0.8125rem] leading-[1.4] text-destructive"
        >
          <CircleAlert
            aria-hidden="true"
            strokeWidth={1.75}
            className="mt-px size-4 shrink-0"
          />
          <span>{error}</span>
        </p>
      ) : (
        hint && (
          <p
            id={messageId}
            className="text-[0.8125rem] leading-[1.4] text-muted-foreground"
          >
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function SubmitButton({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <Button
      type="submit"
      // Not `disabled`, which would take the focus away from it. The submit
      // handler is what keeps the form from being sent twice.
      aria-disabled={pending}
      className="mt-1 h-11 w-full gap-2 rounded-md border-0 text-[0.9375rem] hover:bg-[color-mix(in_srgb,var(--primary)_90%,#000)] focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid aria-disabled:cursor-progress aria-disabled:opacity-80"
    >
      {pending && (
        <Spinner
          aria-hidden="true"
          role={undefined}
          aria-label={undefined}
          className="motion-reduce:animate-none"
        />
      )}
      {pending ? pendingLabel : label}
    </Button>
  );
}
