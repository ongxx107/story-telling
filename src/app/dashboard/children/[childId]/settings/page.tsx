import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Skeleton } from "@/components/skeleton";
import { Card } from "@/components/ui";
import { getDb } from "@/db/client";
import { childSettingsSchema } from "@/lib/child-settings";
import { requireCaregiver } from "@/server/auth/session";
import { getChild } from "@/server/children";
import { removeChild } from "../../../actions";
import { ChildForm } from "../../child-form";

export const metadata: Metadata = { title: "Profile settings" };

async function Settings({ params }: { params: Promise<{ childId: string }> }) {
  const { childId } = await params;
  const caregiver = await requireCaregiver();
  const child = await getChild(getDb(), caregiver.id, childId).catch(() => null);
  if (!child) notFound();
  // Stored values pass the same schema the form uses, so they can be its defaults.
  const initial = childSettingsSchema.parse(child);

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Settings for {child.nickname}</h1>
      <Card>
        <ChildForm childId={child.id} initial={initial} />
      </Card>
      <Card className="mt-6 border-clay/30">
        <h2 className="text-lg font-bold">Delete this profile</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Removes the profile with all of its sessions, events and story memories. This cannot be undone.
        </p>
        <form action={removeChild.bind(null, child.id)} className="mt-4">
          <ConfirmButton question={`Delete the profile “${child.nickname}” and everything stored for it?`}>
            Delete profile
          </ConfirmButton>
        </form>
      </Card>
    </>
  );
}

export default function ChildSettingsPage({ params }: PageProps<"/dashboard/children/[childId]/settings">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Skeleton />}>
        <Settings params={params} />
      </Suspense>
    </div>
  );
}
