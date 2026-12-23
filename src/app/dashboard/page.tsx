import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/skeleton";
import { ButtonLink, Card } from "@/components/ui";
import { getDb } from "@/db/client";
import { avatarEmoji, MAX_CHILDREN } from "@/lib/child-settings";
import { requireCaregiver } from "@/server/auth/session";
import { listChildren } from "@/server/children";

export const metadata: Metadata = { title: "Children" };

async function Children() {
  const caregiver = await requireCaregiver();
  const children = await listChildren(getDb(), caregiver.id);

  if (children.length === 0) {
    return (
      <Card className="text-center">
        <p className="text-4xl" aria-hidden="true">
          🪁
        </p>
        <h2 className="mt-2 text-xl font-bold">Add a first profile</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">
          A profile is a nickname, an age band and a few limits you set. No full name, no birth date, no photo.
        </p>
        <ButtonLink href="/dashboard/children/new" className="mt-4">
          Add a child profile
        </ButtonLink>
      </Card>
    );
  }

  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {children.map((child) => (
          <li key={child.id}>
            <Card className="flex h-full flex-col gap-4">
              <div className="flex items-center gap-3">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-moon-soft text-3xl" aria-hidden="true">
                  {avatarEmoji(child.avatar)}
                </span>
                <div>
                  <h2 className="text-lg font-bold">{child.nickname}</h2>
                  <p className="text-sm text-ink-soft">
                    Age {child.ageBand} · stories in {child.storyLanguage === "de" ? "German" : "English"} · {child.sessionMinutes} min
                    per session
                  </p>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <ButtonLink href={`/play/${child.id}`}>Start a story</ButtonLink>
                <ButtonLink href={`/dashboard/children/${child.id}`} variant="secondary">
                  Activity
                </ButtonLink>
                <ButtonLink href={`/dashboard/children/${child.id}/settings`} variant="ghost">
                  Settings
                </ButtonLink>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {children.length < MAX_CHILDREN ? (
        <p className="mt-6">
          <Link href="/dashboard/children/new" className="text-sm font-semibold text-moss-dark underline">
            + Add another profile
          </Link>
        </p>
      ) : null}
    </>
  );
}

export default function DashboardPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-bold">Children</h1>
      <p className="mb-6 text-sm text-ink-soft">Start a story together, set limits, and see what happened in past stories.</p>
      <Suspense fallback={<Skeleton lines={2} />}>
        <Children />
      </Suspense>
    </>
  );
}
