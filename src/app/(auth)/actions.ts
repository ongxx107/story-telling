"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { caregivers } from "@/db/schema";
import { hashPassword, verifyAgainstNothing, verifyPassword } from "@/server/auth/password";
import { createAuthSession, destroyAuthSession } from "@/server/auth/session";

/** `email` and `consent` hand back what was entered, so a rejected form keeps it. The password is never handed back. */
export type AuthFormState = { message?: string; errors?: Record<string, string>; email?: string; consent?: boolean };

const email = z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address.").max(254));

const signupSchema = z.object({
  email,
  password: z.string().min(10, "Use at least 10 characters.").max(200, "That password is too long."),
  consent: z.literal("on", "Please confirm before creating an account."),
});

const loginSchema = z.object({ email, password: z.string().min(1, "Please enter your password.").max(200) });

function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
}

export async function signup(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const typedEmail = String(formData.get("email") ?? "");
  const consent = formData.get("consent") === "on";
  const parsed = signupSchema.safeParse({
    email: typedEmail,
    password: formData.get("password"),
    consent: formData.get("consent") ?? undefined,
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email: typedEmail, consent };

  const [created] = await getDb()
    .insert(caregivers)
    .values({ email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) })
    .onConflictDoNothing({ target: caregivers.email })
    .returning({ id: caregivers.id });
  if (!created) {
    return { errors: { email: "An account with this email already exists. Try logging in." }, email: typedEmail, consent };
  }

  await createAuthSession(created.id);
  redirect("/dashboard");
}

export async function login(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const typedEmail = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email: typedEmail, password: formData.get("password") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), email: typedEmail };

  const [account] = await getDb()
    .select({ id: caregivers.id, passwordHash: caregivers.passwordHash })
    .from(caregivers)
    .where(eq(caregivers.email, parsed.data.email));
  const ok = account
    ? await verifyPassword(parsed.data.password, account.passwordHash)
    : await verifyAgainstNothing(parsed.data.password);
  // One message for both cases, so the form does not reveal which emails have an account.
  if (!account || !ok) return { message: "Email or password is not correct.", email: typedEmail };

  await createAuthSession(account.id);
  redirect("/dashboard");
}

export async function logout(): Promise<void> {
  await destroyAuthSession();
  redirect("/");
}
