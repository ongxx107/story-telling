import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <Card>
      <h1 className="mb-1 text-2xl font-bold">Welcome back</h1>
      <p className="mb-6 text-sm text-ink-soft">The caregiver area: profiles, limits and what happened in the stories.</p>
      <AuthForm mode="login" />
    </Card>
  );
}
