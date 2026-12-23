import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <Card>
      <h1 className="mb-1 text-2xl font-bold">Create a caregiver account</h1>
      <p className="mb-6 text-sm text-ink-soft">
        Only an email and a password. Child profiles use a nickname and an age band, nothing more.
      </p>
      <AuthForm mode="signup" />
    </Card>
  );
}
