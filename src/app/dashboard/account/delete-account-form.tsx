"use client";

import { useActionState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { removeAccount, type DeleteAccountState } from "../actions";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(removeAccount, {});
  return (
    <form action={action} className="mt-4 space-y-3">
      <Field label="Type your email address to confirm" error={state.message}>
        <input className={inputClass} name="confirm" type="email" autoComplete="off" required />
      </Field>
      <Button type="submit" variant="danger" disabled={pending}>
        {pending ? "Deleting…" : "Delete my account and all data"}
      </Button>
    </form>
  );
}
