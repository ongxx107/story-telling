import type { Metadata } from "next";
import { Suspense } from "react";
import { buttonClass, Card } from "@/components/ui";
import { requireCaregiver } from "@/server/auth/session";
import { DeleteAccountForm } from "./delete-account-form";

export const metadata: Metadata = { title: "Account & data" };

async function Email() {
  const caregiver = await requireCaregiver();
  return <strong>{caregiver.email}</strong>;
}

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Account &amp; data</h1>

      <Card>
        <h2 className="text-lg font-bold">What is stored</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          <li>
            Your email and a password hash. Signed in as{" "}
            <Suspense fallback={<span className="text-ink-soft">…</span>}>
              <Email />
            </Suspense>
            .
          </li>
          <li>Per child: a nickname, an age band, a picture and the limits you set.</li>
          <li>
            Per answer in a story: the scene, the skill the scene is about, the category the answer was mapped to, how
            it was given (tap, voice, text) and a time.
          </li>
          <li>If you switched it on: one remembered story choice per story.</li>
        </ul>
        <h2 className="mt-5 text-lg font-bold">What is never stored</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          <li>No audio. The database refuses any event marked as having raw audio.</li>
          <li>No transcripts. There is no column that could hold what was said or typed.</li>
          <li>No full names, birth dates, photos, locations or contacts.</li>
          <li>No scores, levels or assessments.</li>
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Export</h2>
        <p className="mt-1 text-sm text-ink-soft">Download everything stored for this account as one JSON file.</p>
        {/* A plain link: the route handler answers with a file, not a page. */}
        <a href="/api/export" download className={buttonClass("secondary", "mt-4")}>
          Download my data
        </a>
      </Card>

      <Card className="border-clay/30">
        <h2 className="text-lg font-bold">Delete account</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Removes the account with every profile, session and event. To delete only one child&apos;s activity or profile,
          open that profile instead.
        </p>
        <DeleteAccountForm />
      </Card>
    </div>
  );
}
