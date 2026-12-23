import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const BUTTON_VARIANTS = {
  primary: "bg-moss text-white hover:bg-moss-dark",
  secondary: "border border-line bg-card text-ink hover:border-moss hover:text-moss-dark",
  danger: "bg-clay text-white hover:brightness-95",
  ghost: "text-ink-soft hover:bg-line/50 hover:text-ink",
} as const;

type Variant = keyof typeof BUTTON_VARIANTS;

export function buttonClass(variant: Variant = "primary", extra = ""): string {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${extra}`.trim();
}

export function Button({ variant = "primary", className = "", ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button {...props} className={buttonClass(variant, className)} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...props} className={buttonClass(variant, className)} />;
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div {...props} className={`rounded-3xl border border-line bg-card p-6 shadow-sm ${className}`} />;
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink-soft">{hint}</span> : null}
      {error ? (
        <span role="alert" className="mt-1 block text-xs font-semibold text-clay">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink placeholder:text-ink-soft/60 focus:border-moss";

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error"; children: ReactNode }) {
  const tones = {
    info: "border-moss/30 bg-moss-soft text-moss-dark",
    warn: "border-moon bg-moon-soft text-ink",
    error: "border-clay/40 bg-clay-soft text-clay",
  } as const;
  return <div className={`rounded-2xl border px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <circle cx="16" cy="16" r="15" fill="#26233a" />
        <path d="M21 6a11 11 0 1 0 5 17A9 9 0 0 1 21 6z" fill="#f6c453" />
        <circle cx="10" cy="9" r="1.2" fill="#fffdf8" />
        <circle cx="7" cy="16" r="0.8" fill="#fffdf8" />
      </svg>
      Storyturn
    </span>
  );
}
