/**
 * The play service: the only place where a child's answer meets the database.
 *
 * It resolves an answer to a category (a tap directly, speech or text through
 * the bounded intent matcher), lets the engine decide what happens, and stores
 * the new state plus one minimal event. The words of an answer exist only in
 * memory for the length of one call: there is no column they could go into.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { systemLines } from "@content/system-lines";
import type { Db, DbOrTx } from "@/db/client";
import { childProfiles, playSessions, sessionEvents, stories, storyMemories } from "@/db/schema";
import { findStory, getScene } from "@/lib/content";
import { DEFAULT_LANG, isLang, type Content, type Lang, type Scene, type Story } from "@/lib/content/schema";
import type { Embedder } from "@/lib/embeddings";
import {
  buildSceneView,
  EngineError,
  initialState,
  pickOfflineActivity,
  step,
  type Resolution,
  type StepOutcome,
} from "@/lib/engine/engine";
import type { ResponseEvent, SceneView, SessionStatus } from "@/lib/engine/types";
import { resolveUtterance } from "@/lib/intent/resolve";

export type PlayDeps = { db: Db; embedder: Embedder; content: Content };

export type PlayErrorCode = "not-found" | "daily-limit" | "voice-disabled" | "bad-input" | "not-indexed";

export class PlayError extends Error {
  constructor(
    readonly code: PlayErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PlayError";
  }
}

/** What the player can send. `say` carries recognised speech or typed text. */
export type PlayInput =
  | { type: "continue" }
  | { type: "tap"; choiceKey: string }
  | { type: "say"; mode: "text" | "voice"; text: string }
  | { type: "stop" }
  | { type: "grown-up" };

export type OfflineActivity = { title: string; description: string; minutes: number };

/** Shown when a session is over or paused. */
export type WrapUp = {
  reason: Exclude<SessionStatus, "active">;
  message: string;
  activity: OfflineActivity | null;
};

export type PlayTurn = {
  sessionId: string;
  childId: string;
  status: SessionStatus;
  /** What the last answer led to; "started" and "current" when nothing was answered. */
  outcome: StepOutcome | "started" | "current";
  /** The pre-written line to say before the scene in `view`. */
  reply: string | null;
  view: SceneView;
  wrapUp: WrapUp | null;
  settings: { narration: boolean; voiceInput: boolean };
};

type ChildRow = typeof childProfiles.$inferSelect;
type SessionRow = typeof playSessions.$inferSelect;
type Loaded = { session: SessionRow; child: ChildRow; story: Story; lang: Lang; elapsedSeconds: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new PlayError("not-found", "This session does not exist.");

/** Minutes of story time since midnight (database time zone), over all sessions of a child. */
export async function minutesPlayedToday(db: DbOrTx, childId: string): Promise<number> {
  const result = await db.execute<{ seconds: number }>(sql`
    SELECT coalesce(sum(extract(epoch FROM (coalesce(ended_at, last_activity_at) - started_at))), 0)::float8 AS seconds
    FROM play_sessions
    WHERE child_id = ${childId} AND started_at >= date_trunc('day', now())
  `);
  return Number(result.rows[0]?.seconds ?? 0) / 60;
}

/** Remembered story choices, or undefined when the caregiver has not opted in. */
async function loadMemory(db: DbOrTx, child: ChildRow, storyId: string): Promise<Record<string, string> | undefined> {
  if (!child.continuityEnabled) return undefined;
  const rows = await db
    .select({ flag: storyMemories.flag, value: storyMemories.value })
    .from(storyMemories)
    .where(and(eq(storyMemories.childId, child.id), eq(storyMemories.storyId, storyId)));
  return Object.fromEntries(rows.map((row) => [row.flag, row.value]));
}

/** Keeps only the flags the story declares as persistent, e.g. the colour of a ribbon. */
async function saveMemory(db: DbOrTx, childId: string, story: Story, flags: Record<string, string>): Promise<void> {
  for (const [flag, values] of Object.entries(story.persistentFlags)) {
    const value = flags[flag];
    if (!value || !(value in values)) continue;
    await db
      .insert(storyMemories)
      .values({ childId, storyId: story.id, flag, value })
      .onConflictDoUpdate({
        target: [storyMemories.childId, storyMemories.storyId, storyMemories.flag],
        set: { value, updatedAt: sql`now()` },
      });
  }
}

function practisedSoFar(db: DbOrTx, sessionId: string): Promise<Pick<ResponseEvent, "sceneKey" | "skillTag" | "matchedBy">[]> {
  return db
    .select({ sceneKey: sessionEvents.sceneKey, skillTag: sessionEvents.skillTag, matchedBy: sessionEvents.matchedBy })
    .from(sessionEvents)
    .where(eq(sessionEvents.sessionId, sessionId))
    .orderBy(asc(sessionEvents.id)) as Promise<Pick<ResponseEvent, "sceneKey" | "skillTag" | "matchedBy">[]>;
}

function authoredActivity(story: Story): string {
  const ending = story.scenes.find((scene): scene is Extract<Scene, { kind: "ending" }> => scene.kind === "ending");
  return ending!.activity;
}

async function loadSession(db: DbOrTx, deps: PlayDeps, caregiverId: string, sessionId: string, lock: boolean): Promise<Loaded> {
  if (!UUID.test(sessionId)) throw notFound();
  const query = db
    .select({
      session: playSessions,
      child: childProfiles,
      elapsedSeconds: sql<number>`extract(epoch FROM (now() - ${playSessions.startedAt}))::float8`,
    })
    .from(playSessions)
    .innerJoin(childProfiles, eq(childProfiles.id, playSessions.childId))
    // The join on the caregiver is the authorisation check: other accounts' sessions do not exist here.
    .where(and(eq(playSessions.id, sessionId), eq(childProfiles.caregiverId, caregiverId)));
  const [row] = await (lock ? query.for("update", { of: playSessions }) : query);
  if (!row) throw notFound();

  const story = findStory(row.session.storyId, deps.content);
  if (!story) throw notFound();
  let session = row.session;
  if (story.version !== session.storyVersion) {
    // The story was edited after this session began. Its saved position may no
    // longer exist, so close the session instead of guessing where it was.
    [session] = await db
      .update(playSessions)
      .set({
        state: initialState(story),
        storyVersion: story.version,
        status: session.status === "active" ? "stopped" : session.status,
        endedAt: session.endedAt ?? sql`now()`,
      })
      .where(eq(playSessions.id, session.id))
      .returning();
  }
  return {
    session,
    child: row.child,
    story,
    lang: isLang(session.lang) ? session.lang : DEFAULT_LANG,
    elapsedSeconds: Number(row.elapsedSeconds),
  };
}

async function buildTurn(
  db: DbOrTx,
  deps: PlayDeps,
  loaded: Loaded,
  last: { outcome: PlayTurn["outcome"]; reply: string | null },
): Promise<PlayTurn> {
  const { session, child, story, lang } = loaded;
  const status = session.status as SessionStatus;
  const { ontology, globalIntents } = deps.content;
  const over = status === "completed" || status === "time-limit";
  const practised = over ? await practisedSoFar(db, session.id) : [];
  const view = buildSceneView({
    story,
    ontology,
    state: session.state,
    lang,
    memory: await loadMemory(db, child, story.id),
    practised,
  });

  const intentReply = (key: string) => globalIntents.find((intent) => intent.key === key)?.reply[lang] ?? "";
  let wrapUp: WrapUp | null = null;
  if (status === "completed") {
    wrapUp = { reason: status, message: view.ending?.invitation ?? "", activity: view.ending?.activity ?? null };
  } else if (status === "time-limit") {
    const id = pickOfflineActivity({ story, ontology, practised, fallbackActivity: authoredActivity(story) });
    const activity = ontology.activities.find((candidate) => candidate.id === id);
    wrapUp = {
      reason: status,
      message: systemLines.sessionTimeUp[lang],
      activity: activity
        ? { title: activity.title[lang], description: activity.description[lang], minutes: activity.minutes }
        : null,
    };
  } else if (status === "stopped") {
    wrapUp = { reason: status, message: intentReply("stop"), activity: null };
  } else if (status === "needs-grown-up") {
    wrapUp = { reason: status, message: intentReply("grown-up"), activity: null };
  }

  return {
    sessionId: session.id,
    childId: child.id,
    status,
    outcome: last.outcome,
    reply: last.reply,
    view,
    wrapUp,
    settings: { narration: child.narrationEnabled, voiceInput: child.voiceInputEnabled },
  };
}

/** Starts a session for a child, unless today's story time is used up. */
export async function startSession(
  deps: PlayDeps,
  args: { caregiverId: string; childId: string; storyId: string },
): Promise<PlayTurn> {
  const story = findStory(args.storyId, deps.content);
  if (!story || !UUID.test(args.childId)) throw notFound();

  return deps.db.transaction(async (tx) => {
    // Locking the profile makes two quick taps on "start" run one after the other.
    const [child] = await tx
      .select()
      .from(childProfiles)
      .where(and(eq(childProfiles.id, args.childId), eq(childProfiles.caregiverId, args.caregiverId)))
      .for("update");
    if (!child) throw notFound();
    const lang = isLang(child.storyLanguage) ? child.storyLanguage : DEFAULT_LANG;

    const [indexed] = await tx.select({ id: stories.id }).from(stories).where(eq(stories.id, story.id));
    if (!indexed) throw new PlayError("not-indexed", "The story index is empty. Run `npm run db:seed` first.");

    // A session left open (a closed tab, an empty battery) ends where it was last used.
    await tx
      .update(playSessions)
      .set({ status: "stopped", endedAt: sql`${playSessions.lastActivityAt}` })
      .where(and(eq(playSessions.childId, child.id), eq(playSessions.status, "active")));

    if ((await minutesPlayedToday(tx, child.id)) >= child.dailyMinutes) {
      throw new PlayError("daily-limit", systemLines.dailyTimeUp[lang]);
    }

    const [session] = await tx
      .insert(playSessions)
      .values({ childId: child.id, storyId: story.id, storyVersion: story.version, lang, state: initialState(story) })
      .returning();
    return buildTurn(tx, deps, { session, child, story, lang, elapsedSeconds: 0 }, { outcome: "started", reply: null });
  });
}

/** The current scene of a session, e.g. after the page was reloaded. */
export async function getTurn(deps: PlayDeps, args: { caregiverId: string; sessionId: string }): Promise<PlayTurn> {
  const loaded = await loadSession(deps.db, deps, args.caregiverId, args.sessionId, false);
  return buildTurn(deps.db, deps, loaded, { outcome: "current", reply: null });
}

async function resolveInput(
  db: DbOrTx,
  deps: PlayDeps,
  input: PlayInput,
  context: { scene: Scene; story: Story; lang: Lang; child: ChildRow },
): Promise<Resolution> {
  switch (input.type) {
    case "continue":
      return { kind: "continue" };
    case "tap":
      return { kind: "choice", choiceKey: input.choiceKey, method: "tap" };
    case "stop":
      return { kind: "global", intent: "stop", method: "tap" };
    case "grown-up":
      return { kind: "global", intent: "grown-up", method: "tap" };
    case "say": {
      if (input.mode === "voice" && !context.child.voiceInputEnabled) {
        throw new PlayError("voice-disabled", "Voice input is switched off for this profile.");
      }
      if (context.scene.kind !== "question") throw new PlayError("bad-input", "This scene does not ask a question.");
      const { decision } = await resolveUtterance({
        db,
        embedder: deps.embedder,
        utterance: input.text,
        storyId: context.story.id,
        scene: context.scene,
        lang: context.lang,
      });
      if (decision.kind === "choice") return { kind: "choice", choiceKey: decision.choiceKey, method: decision.method };
      if (decision.kind === "global") return { kind: "global", intent: decision.intent, method: decision.method };
      return { kind: "no-match" };
    }
  }
}

/**
 * Handles one answer. `sceneKey` is the scene the player was showing: if the
 * session has moved on (a double tap, a second tab), nothing is changed and the
 * current scene is returned instead.
 */
export async function respond(
  deps: PlayDeps,
  args: { caregiverId: string; sessionId: string; sceneKey: string; input: PlayInput },
): Promise<PlayTurn> {
  return deps.db.transaction(async (tx) => {
    const loaded = await loadSession(tx, deps, args.caregiverId, args.sessionId, true);
    const { session, child, story, lang } = loaded;
    if (session.status !== "active" || args.sceneKey !== session.state.sceneKey) {
      return buildTurn(tx, deps, loaded, { outcome: "current", reply: null });
    }

    const scene = getScene(story, session.state.sceneKey);
    const resolution = await resolveInput(tx, deps, args.input, { scene, story, lang, child });
    let result;
    try {
      result = step({
        story,
        globalIntents: deps.content.globalIntents,
        state: session.state,
        resolution,
        inputMode: args.input.type === "say" ? args.input.mode : "tap",
        lang,
      });
    } catch (error) {
      if (error instanceof EngineError) throw new PlayError("bad-input", error.message);
      throw error;
    }

    let status = result.status;
    if (status === "active" && result.outcome === "advanced") {
      // Sessions end between scenes, never in the middle of one.
      if (getScene(story, result.state.sceneKey).kind === "ending") status = "completed";
      else if (loaded.elapsedSeconds >= child.sessionMinutes * 60) status = "time-limit";
    }

    if (result.event) await tx.insert(sessionEvents).values({ sessionId: session.id, ...result.event });
    const [updated] = await tx
      .update(playSessions)
      .set({
        state: result.state,
        status,
        lastActivityAt: sql`now()`,
        endedAt: status === "active" ? null : sql`now()`,
      })
      .where(eq(playSessions.id, session.id))
      .returning();

    const turn = await buildTurn(tx, deps, { ...loaded, session: updated }, { outcome: result.outcome, reply: result.reply });
    if (status === "completed" && child.continuityEnabled) await saveMemory(tx, child.id, story, result.state.flags);
    return turn;
  });
}

/** Ends an active session without an event, e.g. when the caregiver leaves the player. */
export async function endSession(deps: PlayDeps, args: { caregiverId: string; sessionId: string }): Promise<void> {
  await deps.db.transaction(async (tx) => {
    const { session } = await loadSession(tx, deps, args.caregiverId, args.sessionId, true);
    if (session.status !== "active") return;
    await tx
      .update(playSessions)
      .set({ status: "stopped", lastActivityAt: sql`now()`, endedAt: sql`now()` })
      .where(eq(playSessions.id, session.id));
  });
}

/** Continues a story that paused for a grown-up. Other states stay as they are. */
export async function resumeSession(deps: PlayDeps, args: { caregiverId: string; sessionId: string }): Promise<PlayTurn> {
  return deps.db.transaction(async (tx) => {
    const loaded = await loadSession(tx, deps, args.caregiverId, args.sessionId, true);
    if (loaded.session.status !== "needs-grown-up") {
      return buildTurn(tx, deps, loaded, { outcome: "current", reply: null });
    }
    await tx
      .update(playSessions)
      .set({ status: "stopped", endedAt: sql`${playSessions.lastActivityAt}` })
      .where(and(eq(playSessions.childId, loaded.child.id), eq(playSessions.status, "active")));
    const [session] = await tx
      .update(playSessions)
      .set({ status: "active", lastActivityAt: sql`now()`, endedAt: null })
      .where(eq(playSessions.id, loaded.session.id))
      .returning();
    return buildTurn(tx, deps, { ...loaded, session }, { outcome: "current", reply: null });
  });
}
