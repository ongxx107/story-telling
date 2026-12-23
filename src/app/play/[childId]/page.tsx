import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { systemLines } from "@content/system-lines";
import { SceneArt } from "@/components/scene-art";
import { Skeleton } from "@/components/skeleton";
import { Notice } from "@/components/ui";
import { getDb } from "@/db/client";
import { startStory } from "@/app/dashboard/actions";
import { avatarEmoji } from "@/lib/child-settings";
import { getContent } from "@/lib/content";
import { DEFAULT_LANG, isLang } from "@/lib/content/schema";
import { requireCaregiver } from "@/server/auth/session";
import { getChild } from "@/server/children";
import { minutesPlayedToday } from "@/server/play";

export const metadata: Metadata = { title: "Choose a story" };

async function Picker({
  params,
  searchParams,
}: {
  params: Promise<{ childId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ childId }, query] = await Promise.all([params, searchParams]);
  const caregiver = await requireCaregiver();
  const db = getDb();
  const child = await getChild(db, caregiver.id, childId).catch(() => null);
  if (!child) notFound();

  const lang = isLang(child.storyLanguage) ? child.storyLanguage : DEFAULT_LANG;
  const left = Math.max(0, Math.round(child.dailyMinutes - (await minutesPlayedToday(db, child.id))));
  const stories = getContent().stories;

  return (
    <>
      <div className="mb-6 flex items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-moon-soft text-4xl" aria-hidden="true">
          {avatarEmoji(child.avatar)}
        </span>
        <div>
          <h1 className="text-2xl font-bold">A story for {child.nickname}</h1>
          <p className="text-sm text-ink-soft">
            {left > 0 ? `${left} min of story time left today` : "Today's story time is used up"} · one session lasts up to{" "}
            {child.sessionMinutes} min · spoken answers are {child.voiceInputEnabled ? "on" : "off"}
          </p>
        </div>
      </div>

      {query.blocked === "daily-limit" || left === 0 ? <Notice tone="warn">{systemLines.dailyTimeUp[lang]}</Notice> : null}
      {query.blocked === "not-indexed" ? (
        <Notice tone="error">
          The story index is empty. Run <code>npm run db:seed</code> and try again.
        </Notice>
      ) : null}

      <ul className="mt-6 grid gap-6 sm:grid-cols-2">
        {stories.map((story) => (
          <li key={story.id}>
            <div className="overflow-hidden rounded-3xl border border-line bg-card shadow-sm">
              <SceneArt art={story.cover} label={story.title[lang]} className="aspect-video w-full" />
              <div className="p-5">
                <h2 className="text-xl font-bold">{story.title[lang]}</h2>
                <p className="mt-1 text-sm text-ink-soft">{story.summary[lang]}</p>
                <p className="mt-2 text-xs text-ink-soft">
                  About {story.estMinutes} min · ages {story.ageBands.join(", ")}
                  {story.ageBands.includes(child.ageBand as (typeof story.ageBands)[number]) ? "" : " · written for another age band"}
                </p>
                <form action={startStory.bind(null, child.id, story.id)} className="mt-4">
                  <button
                    disabled={left === 0}
                    className="min-h-14 w-full rounded-full bg-moss px-6 text-lg font-bold text-white hover:bg-moss-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Start the story <span aria-hidden="true">▶</span>
                  </button>
                </form>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-8 text-sm text-ink-soft">
        Stay close while the story runs. It is made to be used together, and it ends on its own after the session time.
      </p>
    </>
  );
}

export default function PlayPage({ params, searchParams }: PageProps<"/play/[childId]">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <Link href="/dashboard" className="mb-6 inline-block text-sm font-semibold text-moss-dark underline">
        ← Caregiver area
      </Link>
      <Suspense fallback={<Skeleton />}>
        <Picker params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
