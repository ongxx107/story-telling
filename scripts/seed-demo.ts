/**
 * Creates a demo account with two made-up child profiles and a few days of
 * synthetic activity: npm run db:seed:demo
 *
 * The sessions are not written straight into the tables. They are played
 * through the real play service with a seeded random policy (taps, example
 * phrases, the odd off-topic answer), so the demo data is exactly what the app
 * itself would record. Afterwards the timestamps are moved into the past.
 *
 * A plain run resets the demo account. With --if-missing an existing one is
 * left alone, which is what the container does on every start.
 */
import "./load-env";
import { eq, sql } from "drizzle-orm";
import { closeDb, getDb } from "../src/db/client";
import { caregivers, playSessions } from "../src/db/schema";
import type { ChildSettings } from "../src/lib/child-settings";
import { getContent } from "../src/lib/content";
import { getEmbedder } from "../src/lib/embeddings";
import { hashPassword } from "../src/server/auth/password";
import { createChild } from "../src/server/children";
import { respond, startSession, type PlayDeps, type PlayInput, type PlayTurn } from "../src/server/play";

export const DEMO_EMAIL = "demo@storyturn.test";
export const DEMO_PASSWORD = "storyturn-demo";
const STORY = "moon-kite";

/** Small deterministic generator, so every run produces the same demo data. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Plan = { daysAgo: number; minutes: number; ends?: "stop" | "grown-up"; afterScenes?: number };

const OFF_TOPIC = { en: ["I like pizza", "look at my shoes"], de: ["ich mag Pizza", "guck mal meine Schuhe"] };

async function playSession(deps: PlayDeps, caregiverId: string, childId: string, spoken: boolean, plan: Plan, random: () => number) {
  const story = deps.content.stories.find((candidate) => candidate.id === STORY)!;
  let turn: PlayTurn = await startSession(deps, { caregiverId, childId, storyId: STORY });
  const send = async (input: PlayInput) => {
    turn = await respond(deps, { caregiverId, sessionId: turn.sessionId, sceneKey: turn.view.sceneKey, input });
  };

  for (let guard = 0; guard < 80 && turn.status === "active"; guard++) {
    const scene = story.scenes.find((candidate) => candidate.key === turn.view.sceneKey)!;
    const scenesSeen = turn.view.progress;
    if (plan.ends && guard >= (plan.afterScenes ?? 3)) {
      await send({ type: plan.ends });
      break;
    }
    if (scene.kind !== "question") {
      await send({ type: "continue" });
      continue;
    }
    const roll = random();
    const choice = scene.choices[Math.floor(random() * scene.choices.length)];
    if (roll < 0.12 && scenesSeen < 0.9) {
      const lines = OFF_TOPIC[turn.view.lang];
      await send({ type: "say", mode: "text", text: lines[Math.floor(random() * lines.length)] });
    } else if (roll < 0.5) {
      const examples = choice.examples[turn.view.lang];
      await send({ type: "say", mode: spoken ? "voice" : "text", text: examples[Math.floor(random() * examples.length)] });
    } else {
      await send({ type: "tap", choiceKey: choice.key });
    }
  }

  // Move the finished session into the past and spread its events over its length.
  const id = turn.sessionId;
  await deps.db.execute(sql`
    UPDATE play_sessions
    SET started_at = now() - make_interval(days => ${plan.daysAgo}, mins => ${plan.minutes} + 5),
        last_activity_at = now() - make_interval(days => ${plan.daysAgo}, mins => 5),
        ended_at = now() - make_interval(days => ${plan.daysAgo}, mins => 5)
    WHERE id = ${id}
  `);
  await deps.db.execute(sql`
    UPDATE session_events e
    SET created_at = s.started_at + (s.ended_at - s.started_at) * (ranked.position::float8 / (ranked.total + 1))
    FROM play_sessions s,
         (SELECT id, row_number() OVER (ORDER BY id) AS position, count(*) OVER () AS total
          FROM session_events WHERE session_id = ${id}) ranked
    WHERE s.id = ${id} AND e.id = ranked.id
  `);
  await deps.db.execute(sql`
    UPDATE story_memories SET updated_at = now() - make_interval(days => ${plan.daysAgo}) WHERE child_id = ${childId}
  `);
  return turn.status;
}

async function main() {
  const deps: PlayDeps = { db: getDb(), embedder: await getEmbedder(), content: getContent() };
  const { db } = deps;

  if (process.argv.includes("--if-missing")) {
    const [existing] = await db.select({ id: caregivers.id }).from(caregivers).where(eq(caregivers.email, DEMO_EMAIL));
    if (existing) {
      console.log(`Demo account ${DEMO_EMAIL} already exists, leaving it as it is.`);
      return;
    }
  }

  // Start clean: deleting the account removes its profiles, sessions and events.
  await db.delete(caregivers).where(eq(caregivers.email, DEMO_EMAIL));
  const [caregiver] = await db
    .insert(caregivers)
    .values({ email: DEMO_EMAIL, passwordHash: await hashPassword(DEMO_PASSWORD) })
    .returning({ id: caregivers.id });

  const base: ChildSettings = {
    nickname: "",
    avatar: "fox",
    ageBand: "5-6",
    storyLanguage: "en",
    sessionMinutes: 10,
    dailyMinutes: 30,
    narrationEnabled: true,
    voiceInputEnabled: false,
    continuityEnabled: false,
  };
  const profiles: { settings: ChildSettings; plans: Plan[] }[] = [
    {
      settings: { ...base, nickname: "Mika", avatar: "fox", voiceInputEnabled: true, continuityEnabled: true },
      plans: [
        { daysAgo: 9, minutes: 7 },
        { daysAgo: 7, minutes: 8 },
        { daysAgo: 6, minutes: 4, ends: "grown-up", afterScenes: 4 },
        { daysAgo: 4, minutes: 9 },
        { daysAgo: 2, minutes: 6 },
        { daysAgo: 1, minutes: 8 },
      ],
    },
    {
      settings: { ...base, nickname: "Lio", avatar: "frog", ageBand: "3-4", storyLanguage: "de", sessionMinutes: 5, dailyMinutes: 20 },
      plans: [
        { daysAgo: 5, minutes: 5 },
        { daysAgo: 3, minutes: 3, ends: "stop", afterScenes: 3 },
        { daysAgo: 1, minutes: 6 },
      ],
    },
  ];

  const random = mulberry32(20261223);
  for (const profile of profiles) {
    const child = await createChild(db, caregiver.id, profile.settings);
    const outcomes: string[] = [];
    for (const plan of profile.plans) {
      outcomes.push(await playSession(deps, caregiver.id, child.id, profile.settings.voiceInputEnabled, plan, random));
    }
    console.log(`${profile.settings.nickname}: ${outcomes.join(", ")}`);
  }

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(playSessions);
  console.log(`Demo account ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD} (${total} sessions in the database, all synthetic).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
