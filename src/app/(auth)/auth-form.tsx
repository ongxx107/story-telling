"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, inputClass, Notice } from "@/components/ui";
import { login, signup, type AuthFormState } from "./actions";

const initial: AuthFormState = {};

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState(mode === "login" ? login : signup, initial);
  const isSignup = mode === "signup";

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.message ? <Notice tone="error">{state.message}</Notice> : null}
      <Field label="Email" error={state.errors?.email}>
        <input
          className={inputClass}
          type="email"
          name="email"
          autoComplete="email"
          defaultValue={state.email ?? ""}
          required
        />
      </Field>
      <Field
        label="Password"
        error={state.errors?.password}
        hint={isSignup ? "At least 10 characters. A short sentence works well." : undefined}
      >
        <input
          className={inputClass}
          type="password"
          name="password"
          autoComplete={isSignup ? "new-password" : "current-password"}
          required
        />
      </Field>
      {isSignup ? (
        <div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="consent" defaultChecked={state.consent ?? false} className="mt-1 h-4 w-4 accent-moss" />
            <span>
              I am an adult, and I understand that Storyturn is a research prototype: it is meant to be tried by adults
              and is not a product for unsupervised use by children.
            </span>
          </label>
          {state.errors?.consent ? (
            <p role="alert" className="mt-1 text-xs font-semibold text-clay">
              {state.errors.consent}
            </p>
          ) : null}
        </div>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "One moment…" : isSignup ? "Create account" : "Log in"}
      </Button>
      <p className="text-center text-sm text-ink-soft">
        {isSignup ? "Already have an account? " : "New here? "}
        <Link className="font-semibold text-moss-dark underline" href={isSignup ? "/login" : "/signup"}>
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
