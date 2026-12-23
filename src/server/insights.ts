/**
 * What the caregiver dashboard shows about a child's sessions.
 *
 * Everything here is a count of things that happened inside the app: which
 * choices were tapped or said, how often a question was asked twice. It is
 * deliberately not a score, a level or an assessment of the child.
 */
import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { playSessions, sessionEvents } from "@/db/schema";
import { findStory } from "@/lib/content";
import type { Content, Lang } from "@/lib/content/schema";
import { isChoiceCategory, SYSTEM_CATEGORIES } from "@/lib/engine/engine";
import { INPUT_MODES, type InputMode, type SessionStatus } from "@/lib/engine/types";
import { nodeId } from "@/lib/graph/build";
import type { ChildProfile } from "./children";
import { describePath, getNodes, spreadActivation } from "./graph";
import { minutesPlayedToday } from "./play";

export type ChildInsights = {
  totals: { sessions: number; completed: number; minutes: number; minutesToday: number; ownAnswers: number };
  /** Skills that came up in answers the child gave, most frequent first. */
  skills: { id: string; label: string; description: string; moments: number }[];
  inputModes: Record<InputMode, number>;
  support: { secondTries: number; guided: number; unsure: number };
  choices: { storyTitle: string; sceneTitle: string; label: string; icon: string; count: number }[];
  vocabulary: { id: string; term: string; definition: string }[];
  sessions: { id: string; storyTitle: string; startedAt: Date; minutes: number; status: SessionStatus; answers: number }[];
  suggestions: { id: string; title: string; description: string; minutes: number; why: string }[];
};

export async function getChildInsights(db: Db, content: Content, child: ChildProfile, lang: Lang): Promise<ChildInsights> {
  const [sessionRows, eventRows, minutesToday] = await Promise.all([
    db
      .select({
        id: playSessions.id,
        storyId: playSessions.storyId,
        status: playSessions.status,
        startedAt: playSessions.startedAt,
        state: playSessions.state,
        minutes: sql<number>`(extract(epoch FROM (coalesce(${playSessions.endedAt}, ${playSessions.lastActivityAt}) - ${playSessions.startedAt})) / 60)::float8`,
        // The outer table is named in full: inside the subquery a bare "id" would be the event's own id.
        answers: sql<number>`(SELECT count(*) FROM session_events e WHERE e.session_id = play_sessions.id)::int`,
      })
      .from(playSessions)
      .where(eq(playSessions.childId, child.id))
      .orderBy(desc(playSessions.startedAt)),
    db
      .select({
        storyId: playSessions.storyId,
        sceneKey: sessionEvents.sceneKey,
        skillTag: sessionEvents.skillTag,
        responseCategory: sessionEvents.responseCategory,
        inputMode: sessionEvents.inputMode,
        total: sql<number>`count(*)::int`,
      })
      .from(sessionEvents)
      .innerJoin(playSessions, eq(playSessions.id, sessionEvents.sessionId))
      .where(eq(playSessions.childId, child.id))
      .groupBy(playSessions.storyId, sessionEvents.sceneKey, sessionEvents.skillTag, sessionEvents.responseCategory, sessionEvents.inputMode),
    minutesPlayedToday(db, child.id),
  ]);

  const skillMoments = new Map<string, number>();
  const choiceCounts = new Map<string, ChildInsights["choices"][number]>();
  const inputModes = Object.fromEntries(INPUT_MODES.map((mode) => [mode, 0])) as Record<InputMode, number>;
  const support = { secondTries: 0, guided: 0, unsure: 0 };
  let ownAnswers = 0;

  for (const row of eventRows) {
    if (row.responseCategory === SYSTEM_CATEGORIES.noMatch) support.secondTries += row.total;
    if (row.responseCategory === SYSTEM_CATEGORIES.guided) support.guided += row.total;
    if (row.responseCategory === SYSTEM_CATEGORIES.unsure) support.unsure += row.total;
    if (!isChoiceCategory(row.responseCategory)) continue;

    ownAnswers += row.total;
    if (row.inputMode in inputModes) inputModes[row.inputMode as InputMode] += row.total;
    if (row.skillTag) skillMoments.set(row.skillTag, (skillMoments.get(row.skillTag) ?? 0) + row.total);

    const story = findStory(row.storyId, content);
    const scene = story?.scenes.find((candidate) => candidate.key === row.sceneKey);
    const choice = scene?.kind === "question" ? scene.choices.find((candidate) => candidate.key === row.responseCategory) : undefined;
    if (story && scene && choice) {
      const key = `${story.id}/${scene.key}/${choice.key}`;
      const entry = choiceCounts.get(key) ?? {
        storyTitle: story.title[lang],
        sceneTitle: scene.title[lang],
        label: choice.label[lang],
        icon: choice.icon,
        count: 0,
      };
      entry.count += row.total;
      choiceCounts.set(key, entry);
    }
  }

  const skills = [...skillMoments.entries()]
    .map(([id, moments]) => {
      const skill = content.ontology.skills.find((candidate) => candidate.id === id);
      return skill ? { id, label: skill.label[lang], description: skill.description[lang], moments } : null;
    })
    .filter((skill) => skill !== null)
    .sort((a, b) => b.moments - a.moments || a.label.localeCompare(b.label));

  const wordIds = new Set<string>();
  for (const session of sessionRows) {
    const story = findStory(session.storyId, content);
    for (const sceneKey of session.state.visited) {
      story?.scenes.find((scene) => scene.key === sceneKey)?.vocabulary.forEach((word) => wordIds.add(word));
    }
  }
  const vocabulary = content.ontology.words
    .filter((word) => wordIds.has(word.id))
    .map((word) => ({ id: word.id, term: word.term[lang], definition: word.definition[lang] }))
    .sort((a, b) => a.term.localeCompare(b.term));

  return {
    totals: {
      sessions: sessionRows.length,
      completed: sessionRows.filter((session) => session.status === "completed").length,
      minutes: sessionRows.reduce((sum, session) => sum + Number(session.minutes), 0),
      minutesToday,
      ownAnswers,
    },
    skills,
    inputModes,
    support,
    choices: [...choiceCounts.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    vocabulary,
    sessions: sessionRows.slice(0, 10).map((session) => ({
      id: session.id,
      storyTitle: findStory(session.storyId, content)?.title[lang] ?? session.storyId,
      startedAt: session.startedAt,
      minutes: Number(session.minutes),
      status: session.status as SessionStatus,
      answers: session.answers,
    })),
    suggestions: await suggestActivities(db, skills, lang),
  };
}

/**
 * Offline activities for the skills that came up, found by walking the
 * knowledge graph: skill -> activity, and skill -> a skill that builds on it
 * -> activity. The path is returned as the reason.
 */
async function suggestActivities(
  db: Db,
  skills: ChildInsights["skills"],
  lang: Lang,
): Promise<ChildInsights["suggestions"]> {
  if (skills.length === 0) return [];
  const most = skills[0].moments;
  const reached = await spreadActivation(
    db,
    skills.map((skill) => ({ nodeId: nodeId("skill", skill.id), score: skill.moments / most })),
    { maxHops: 2, forward: ["REINFORCED_BY"], backward: ["BUILDS_ON"] },
  );
  const activities = reached.filter((activation) => activation.nodeId.startsWith("activity:")).slice(0, 3);
  const nodes = await getNodes(db, activities.flatMap((a) => [a.seedId, ...a.steps.map((step) => step.nodeId)]), lang);
  return activities.flatMap((activation) => {
    const node = nodes.get(activation.nodeId);
    if (!node) return [];
    return [
      {
        id: node.id,
        title: node.label,
        description: node.description,
        minutes: Number(node.props.minutes ?? 0),
        why: describePath(activation, nodes),
      },
    ];
  });
}
