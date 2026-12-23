/**
 * The play service against a real database: authorisation, limits, the event
 * log and the promise that the words of an answer are stored nowhere.
 */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db/client";
import { caregivers, childProfiles, playSessions, sessionEvents, storyMemories } from "@/db/schema";
import type { ChildSettings } from "@/lib/child-settings";
import { getContent } from "@/lib/content";
import { getEmbedder } from "@/lib/embeddings";
import { createChild } from "@/server/children";
import { endSession, getTurn, PlayError, respond, resumeSession, startSession, type PlayDeps, type PlayTurn } from "@/server/play";

const STORY = "moon-kite";
const settings: ChildSettings = {
  nickname: "Test",
  avatar: "fox",
  ageBand: "5-6",
  storyLanguage: "en",
  sessionMinutes: 10,
  dailyMinutes: 60,
  narrationEnabled: true,
  voiceInputEnabled: false,
  continuityEnabled: false,
};

let deps: PlayDeps;
const caregiverIds: string[] = [];

async function newCaregiver(): Promise<string> {
  const [row] = await deps.db
    .insert(caregivers)
    .values({ email: `test-${randomUUID()}@example.test`, passwordHash: "not-a-real-hash" })
    .returning({ id: caregivers.id });
  caregiverIds.push(row.id);
  return row.id;
}

async function newChild(caregiverId: string, overrides: Partial<ChildSettings> = {}) {
  return createChild(deps.db, caregiverId, { ...settings, ...overrides });
}

/** Plays to the end by continuing through narration and tapping the first choice. */
async function playThrough(caregiverId: string, first: PlayTurn): Promise<PlayTurn> {
  let turn = first;
  for (let guard = 0; guard < 50 && turn.status === "active"; guard++) {
    const input = turn.view.kind === "question"
      ? ({ type: "tap", choiceKey: turn.view.choices[0].key } as const)
      : ({ type: "continue" } as const);
    turn = await respond(deps, { caregiverId, sessionId: turn.sessionId, sceneKey: turn.view.sceneKey, input });
  }
  return turn;
}

const errorCode = (promise: Promise<unknown>) =>
  promise.then(
    () => "no error",
    (error: unknown) => (error instanceof PlayError ? error.code : `unexpected: ${String(error)}`),
  );

beforeAll(async () => {
  deps = { db: getDb(), embedder: await getEmbedder(), content: getContent() };
});

afterAll(async () => {
  for (const id of caregiverIds) await deps.db.delete(caregivers).where(eq(caregivers.id, id));
  await closeDb();
});

describe("play service", () => {
  it("plays a whole story by taps and logs one minimal event per answer", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    expect(started).toMatchObject({ status: "active", outcome: "started", wrapUp: null });
    expect(started.view.sceneKey).toBe("hello-tavi");
    expect(started.view.recall).toBeNull();

    const finished = await playThrough(caregiverId, started);
    expect(finished.status).toBe("completed");
    expect(finished.view.kind).toBe("ending");
    expect(finished.wrapUp?.reason).toBe("completed");
    expect(finished.wrapUp?.activity?.title).toBeTruthy();

    const events = await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, started.sessionId));
    expect(events.length).toBeGreaterThanOrEqual(4);
    expect(events.every((event) => event.rawAudioStored === false && event.inputMode === "tap")).toBe(true);
    expect(events[0]).toMatchObject({ sceneKey: "hello-tavi", responseCategory: "ribbon-red", matchedBy: "tap" });

    const [session] = await deps.db.select().from(playSessions).where(eq(playSessions.id, started.sessionId));
    expect(session.endedAt).not.toBeNull();
    // Nothing is remembered unless the caregiver switched continuity on.
    expect(await deps.db.select().from(storyMemories).where(eq(storyMemories.childId, child.id))).toHaveLength(0);
  });

  it("maps a typed answer to a category and stores none of its words", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const utterance = "zxqv the blue one please zxqv";
    const turn = await respond(deps, {
      caregiverId,
      sessionId: started.sessionId,
      sceneKey: "hello-tavi",
      input: { type: "say", mode: "text", text: utterance },
    });
    expect(turn.outcome).toBe("advanced");
    expect(turn.view.flags).toEqual({ ribbon: "blue" });

    const stored = await deps.db.execute(sql`
      SELECT (SELECT coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) FROM session_events e WHERE e.session_id = ${started.sessionId})::text AS events,
             (SELECT to_jsonb(s)::text FROM play_sessions s WHERE s.id = ${started.sessionId}) AS session
    `);
    const dump = JSON.stringify(stored.rows[0]);
    expect(dump).toContain("ribbon-blue");
    expect(dump).toContain("keyword");
    expect(dump).not.toContain("zxqv");
    expect(dump).not.toContain("please");
  });

  it("asks again on an off-topic answer and guides after two more tries", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    let turn = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const say = () =>
      respond(deps, {
        caregiverId,
        sessionId: turn.sessionId,
        sceneKey: "hello-tavi",
        input: { type: "say", mode: "text", text: "qwertz uiop" },
      });
    turn = await say();
    expect(turn).toMatchObject({ outcome: "clarify", status: "active" });
    expect(turn.view.sceneKey).toBe("hello-tavi");
    expect(turn.reply).toBeTruthy();
    turn = await say();
    expect(turn.outcome).toBe("clarify");
    turn = await say();
    expect(turn.outcome).toBe("advanced");
    const events = await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, turn.sessionId));
    expect(events.map((event) => event.responseCategory)).toEqual(["no-match", "no-match", "guided"]);
  });

  it("refuses voice input unless the caregiver enabled it", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const voice = { type: "say", mode: "voice", text: "red" } as const;
    expect(
      await errorCode(respond(deps, { caregiverId, sessionId: started.sessionId, sceneKey: "hello-tavi", input: voice })),
    ).toBe("voice-disabled");

    await deps.db.update(childProfiles).set({ voiceInputEnabled: true }).where(eq(childProfiles.id, child.id));
    const turn = await respond(deps, { caregiverId, sessionId: started.sessionId, sceneKey: "hello-tavi", input: voice });
    expect(turn.outcome).toBe("advanced");
    const [event] = await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, started.sessionId));
    expect(event).toMatchObject({ inputMode: "voice", rawAudioStored: false });
  });

  it("hides sessions and profiles from other accounts", async () => {
    const owner = await newCaregiver();
    const stranger = await newCaregiver();
    const child = await newChild(owner);
    const started = await startSession(deps, { caregiverId: owner, childId: child.id, storyId: STORY });

    expect(await errorCode(getTurn(deps, { caregiverId: stranger, sessionId: started.sessionId }))).toBe("not-found");
    expect(
      await errorCode(
        respond(deps, { caregiverId: stranger, sessionId: started.sessionId, sceneKey: "hello-tavi", input: { type: "stop" } }),
      ),
    ).toBe("not-found");
    expect(await errorCode(endSession(deps, { caregiverId: stranger, sessionId: started.sessionId }))).toBe("not-found");
    expect(await errorCode(startSession(deps, { caregiverId: stranger, childId: child.id, storyId: STORY }))).toBe("not-found");
    expect(await errorCode(getTurn(deps, { caregiverId: owner, sessionId: "not-a-uuid" }))).toBe("not-found");
    expect((await getTurn(deps, { caregiverId: owner, sessionId: started.sessionId })).status).toBe("active");
  });

  it("ignores an answer for a scene the session has already left", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const tap = { type: "tap", choiceKey: "ribbon-yellow" } as const;
    const first = await respond(deps, { caregiverId, sessionId: started.sessionId, sceneKey: "hello-tavi", input: tap });
    const again = await respond(deps, { caregiverId, sessionId: started.sessionId, sceneKey: "hello-tavi", input: tap });
    expect(first.outcome).toBe("advanced");
    expect(again.outcome).toBe("current");
    expect(again.view.sceneKey).toBe(first.view.sceneKey);
    expect(await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, started.sessionId))).toHaveLength(1);
  });

  it("rejects input that does not fit the scene", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const send = (input: Parameters<typeof respond>[1]["input"]) =>
      errorCode(respond(deps, { caregiverId, sessionId: started.sessionId, sceneKey: "hello-tavi", input }));
    expect(await send({ type: "continue" })).toBe("bad-input");
    expect(await send({ type: "tap", choiceKey: "chose-left-path" })).toBe("bad-input");
  });

  it("ends the session between scenes once the session time is used up", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId, { sessionMinutes: 5 });
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    await deps.db
      .update(playSessions)
      .set({ startedAt: sql`now() - interval '6 minutes'` })
      .where(eq(playSessions.id, started.sessionId));

    const turn = await respond(deps, {
      caregiverId,
      sessionId: started.sessionId,
      sceneKey: "hello-tavi",
      input: { type: "tap", choiceKey: "ribbon-red" },
    });
    expect(turn.status).toBe("time-limit");
    expect(turn.reply).toBeTruthy();
    expect(turn.wrapUp).toMatchObject({ reason: "time-limit" });
    expect(turn.wrapUp?.message).not.toMatch(/tomorrow|come back|again/i);
    expect(turn.wrapUp?.activity).not.toBeNull();
  });

  it("does not start another story when today's time is used up", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId, { sessionMinutes: 5, dailyMinutes: 5 });
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    // The session began a moment ago and "ran" for six minutes; moving it into
    // the future keeps it inside today even when the test runs just after midnight.
    await deps.db
      .update(playSessions)
      .set({ status: "stopped", endedAt: sql`started_at + interval '6 minutes'` })
      .where(eq(playSessions.id, started.sessionId));
    expect(await errorCode(startSession(deps, { caregiverId, childId: child.id, storyId: STORY }))).toBe("daily-limit");
  });

  it("pauses for a grown-up and can be continued", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const started = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const paused = await respond(deps, {
      caregiverId,
      sessionId: started.sessionId,
      sceneKey: "hello-tavi",
      input: { type: "grown-up" },
    });
    expect(paused).toMatchObject({ status: "needs-grown-up", outcome: "paused" });
    expect(paused.wrapUp?.message).toBeTruthy();

    const resumed = await resumeSession(deps, { caregiverId, sessionId: started.sessionId });
    expect(resumed.status).toBe("active");
    expect(resumed.view.sceneKey).toBe("hello-tavi");
  });

  it("stops on request and closes a session that was left open", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId);
    const first = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    const second = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    expect((await getTurn(deps, { caregiverId, sessionId: first.sessionId })).status).toBe("stopped");

    const stopped = await respond(deps, {
      caregiverId,
      sessionId: second.sessionId,
      sceneKey: "hello-tavi",
      input: { type: "stop" },
    });
    expect(stopped).toMatchObject({ status: "stopped", outcome: "ended" });
    const [event] = await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, second.sessionId));
    expect(event).toMatchObject({ responseCategory: "asked-to-stop", skillTag: null });
  });

  it("recalls a story choice next time, only when continuity is switched on", async () => {
    const caregiverId = await newCaregiver();
    const child = await newChild(caregiverId, { continuityEnabled: true });
    const first = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    expect(first.view.recall).toBeNull();
    await playThrough(caregiverId, first);

    const memories = await deps.db.select().from(storyMemories).where(eq(storyMemories.childId, child.id));
    expect(memories).toEqual([expect.objectContaining({ storyId: STORY, flag: "ribbon", value: "red" })]);

    const second = await startSession(deps, { caregiverId, childId: child.id, storyId: STORY });
    expect(second.view.recall).toContain("red");

    await deps.db.update(childProfiles).set({ continuityEnabled: false }).where(eq(childProfiles.id, child.id));
    expect((await getTurn(deps, { caregiverId, sessionId: second.sessionId })).view.recall).toBeNull();
  });
});
