import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { LocalTime } from "@/components/local-time";
import { Skeleton } from "@/components/skeleton";
import { ButtonLink, Card, Notice } from "@/components/ui";
import { getDb } from "@/db/client";
import { avatarEmoji } from "@/lib/child-settings";
import { getContent } from "@/lib/content";
import type { SessionStatus } from "@/lib/engine/types";
import { requireCaregiver } from "@/server/auth/session";
import { getChild } from "@/server/children";
import { getChildInsights, type ChildInsights } from "@/server/insights";
import { clearChildActivity } from "../../actions";

export const metadata: Metadata = { title: "Activity" };

const STATUS_LABELS: Record<SessionStatus, string> = {
  active: "In progress",
  completed: "Finished the story",
  "time-limit": "Ended by the time limit",
  stopped: "Stopped early",
  "needs-grown-up": "Paused for a grown-up",
};

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-sm text-ink-soft">{label}</p>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="text-lg font-bold">{title}</h2>
      {hint ? <p className="mb-4 mt-0.5 text-sm text-ink-soft">{hint}</p> : <div className="mb-4" />}
      {children}
    </Card>
  );
}

function Skills({ skills }: { skills: ChildInsights["skills"] }) {
  const most = Math.max(...skills.map((skill) => skill.moments), 1);
  return (
    <ul className="space-y-3">
      {skills.map((skill) => (
        <li key={skill.id}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{skill.label}</span>
            <span className="text-sm tabular-nums text-ink-soft">{plural(skill.moments, "story moment")}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-line/60" aria-hidden="true">
            <div className="h-2 rounded-full bg-moss" style={{ width: `${(skill.moments / most) * 100}%` }} />
          </div>
          <p className="mt-1 text-sm text-ink-soft">{skill.description}</p>
        </li>
      ))}
    </ul>
  );
}

async function Activity({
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
  const insights = await getChildInsights(db, getContent(), child, "en");
  const { totals, support, inputModes } = insights;
  const empty = totals.sessions === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-moon-soft text-4xl" aria-hidden="true">
          {avatarEmoji(child.avatar)}
        </span>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{child.nickname}</h1>
          <p className="text-sm text-ink-soft">
            Age {child.ageBand} · {child.sessionMinutes} min per session · {child.dailyMinutes} min per day
          </p>
        </div>
        <ButtonLink href={`/play/${child.id}`}>Start a story</ButtonLink>
        <ButtonLink href={`/dashboard/children/${child.id}/settings`} variant="secondary">
          Settings
        </ButtonLink>
      </div>

      {query.cleared ? <Notice>All sessions and story memories of this profile were deleted.</Notice> : null}

      <Notice tone="warn">
        <strong>Observed in-app activity.</strong> These are counts of what happened inside stories: which pictures
        were tapped, which answers were recognised. They are not a test, a score or an assessment of a child, and a
        low or high number says nothing about development.
      </Notice>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile value={String(totals.sessions)} label="sessions" />
        <Tile value={String(totals.completed)} label="stories finished" />
        <Tile value={`${Math.round(totals.minutes)} min`} label="story time in total" />
        <Tile value={`${Math.round(totals.minutesToday)} / ${child.dailyMinutes} min`} label="story time today" />
      </div>

      {empty ? (
        <Card className="text-center text-ink-soft">Nothing here yet. Activity appears after the first story.</Card>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Skills that came up" hint="Story moments in which an own answer was given, by the skill the scene is about.">
              {insights.skills.length > 0 ? <Skills skills={insights.skills} /> : <p className="text-sm text-ink-soft">No answers yet.</p>}
            </Section>

            <Section title="Ideas for offline play" hint="Chosen by following the knowledge graph from the skills on the left.">
              {insights.suggestions.length > 0 ? (
                <ul className="space-y-4">
                  {insights.suggestions.map((activity) => (
                    <li key={activity.id} className="rounded-2xl bg-moss-soft p-4">
                      <p className="font-semibold">
                        {activity.title} <span className="font-normal text-ink-soft">· about {activity.minutes} min</span>
                      </p>
                      <p className="mt-1 text-sm">{activity.description}</p>
                      <p className="mt-2 text-xs text-moss-dark">Why this: {activity.why}.</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">Ideas appear once a story choice was made.</p>
              )}
            </Section>

            <Section title="How answers were given">
              <dl className="grid grid-cols-3 gap-3 text-center">
                {[
                  ["Tapped", inputModes.tap],
                  ["Spoken", inputModes.voice],
                  ["Typed", inputModes.text],
                ].map(([label, count]) => (
                  <div key={label} className="rounded-2xl border border-line bg-white p-3">
                    <dd className="text-xl font-bold tabular-nums">{count}</dd>
                    <dt className="text-sm text-ink-soft">{label}</dt>
                  </div>
                ))}
              </dl>
              <ul className="mt-4 space-y-1 text-sm text-ink-soft">
                <li>The story asked a second time: {plural(support.secondTries, "time")}</li>
                <li>The story helped choose after two tries: {plural(support.guided, "time")}</li>
                <li>“I don’t know” was said: {plural(support.unsure, "time")}</li>
              </ul>
            </Section>

            <Section title="Choices made" hint="The most frequent story choices.">
              <ul className="space-y-2">
                {insights.choices.map((choice) => (
                  <li key={`${choice.sceneTitle}/${choice.label}`} className="flex items-center gap-3 text-sm">
                    <span className="text-xl" aria-hidden="true">
                      {choice.icon}
                    </span>
                    <span className="flex-1">
                      <span className="font-semibold">{choice.label}</span>
                      <span className="text-ink-soft"> · {choice.sceneTitle}</span>
                    </span>
                    <span className="tabular-nums text-ink-soft">{choice.count}×</span>
                  </li>
                ))}
              </ul>
            </Section>
          </div>

          <Section title="Words that appeared" hint="Vocabulary of the scenes that were shown. Hearing a word is not the same as knowing it.">
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {insights.vocabulary.map((word) => (
                <div key={word.id} className="text-sm">
                  <dt className="inline font-semibold">{word.term}</dt>
                  <dd className="inline text-ink-soft"> — {word.definition}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section title="Recent sessions">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-ink-soft">
                  <tr>
                    <th className="pb-2 pr-4 font-semibold">Started</th>
                    <th className="pb-2 pr-4 font-semibold">Story</th>
                    <th className="pb-2 pr-4 font-semibold">Length</th>
                    <th className="pb-2 pr-4 font-semibold">Answers</th>
                    <th className="pb-2 font-semibold">Ended</th>
                  </tr>
                </thead>
                <tbody>
                  {insights.sessions.map((session) => (
                    <tr key={session.id} className="border-t border-line">
                      <td className="py-2 pr-4">
                        <LocalTime iso={session.startedAt.toISOString()} />
                      </td>
                      <td className="py-2 pr-4">{session.storyTitle}</td>
                      <td className="py-2 pr-4 tabular-nums">{Math.max(1, Math.round(session.minutes))} min</td>
                      <td className="py-2 pr-4 tabular-nums">{session.answers}</td>
                      <td className="py-2">{STATUS_LABELS[session.status]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Card className="border-clay/30">
            <h2 className="text-lg font-bold">Delete this activity</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Removes every session, event and story memory of this profile and keeps the profile itself.
            </p>
            <form action={clearChildActivity.bind(null, child.id)} className="mt-4">
              <ConfirmButton question={`Delete all sessions and story memories of “${child.nickname}”?`}>
                Delete activity
              </ConfirmButton>
            </form>
          </Card>
        </>
      )}
    </div>
  );
}

export default function ChildPage({ params, searchParams }: PageProps<"/dashboard/children/[childId]">) {
  return (
    <Suspense fallback={<Skeleton lines={4} />}>
      <Activity params={params} searchParams={searchParams} />
    </Suspense>
  );
}
