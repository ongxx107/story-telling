"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "./ui";

/** A submit button for destructive forms: asks first, and shows when the form is busy. */
export function ConfirmButton({ question, children }: { question: string; children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClass("danger")}
      onClick={(event) => {
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      {pending ? "Deleting…" : children}
    </button>
  );
}
