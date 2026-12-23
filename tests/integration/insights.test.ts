/** Dashboard numbers, graph-based suggestions, export and deletion against a real database. */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db/client";
import { caregivers, playSessions, sessionEvents, storyMemories } from "@/db/schema";
import type { ChildSettings } from "@/lib/child-settings";
import { getContent } from "@/lib/content";
import { getEmbedder } from "@/lib/embeddings";
import { createChild, deleteChild, getChild } from "@/server/children";
import { getChildInsights } from "@/server/insights";
import { respond, startSession, type PlayDeps, type PlayInput } from "@/server/play";
import { deleteAccount, deleteChildActivity, exportCaregiverData } from "@/server/privacy";

const settings: ChildSettings = {
  nickname: "Insight",
  avatar: "cat",
  ageBand: "5-6",
  storyLanguage: "en",
  sessionMinutes: 10,
  dailyMinutes: 60,
  narrationEnabled: true,
  voiceInputEnabled: false,
  continuityEnabled: true,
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

/** One full session: a typed off-topic answer first, then taps on the given choices. */
async function playOnce(caregiverId: string, childId: string, picks: Record<string, string>) {
  let turn = await startSession(deps, { caregiverId, childId, storyId: "moon-kite" });
  const send = async (input: PlayInput) => {
    turn = await respond(deps, { caregiverId, sessionId: turn.sessionId, sceneKey: turn.view.sceneKey, input });
  };
  await send({ type: "say", mode: "text", text: "qwertz uiop" });
  for (let guard = 0; guard < 50 && turn.status === "active"; guard++) {
    if (turn.view.kind !== "question") await send({ type: "continue" });
    else await send({ type: "tap", choiceKey: picks[turn.view.sceneKey] ?? turn.view.choices[0].key });
  }
  return turn;
}

beforeAll(async () => {
  deps = { db: getDb(), embedder: await getEmbedder(), content: getContent() };
});

afterAll(async () => {
  for (const id of caregiverIds) await deps.db.delete(caregivers).where(eq(caregivers.id, id));
  await closeDb();
});

describe("insights", () => {
  it("is empty before the first story", async () => {
    const caregiverId = await newCaregiver();
    const child = await createChild(deps.db, caregiverId, settings);
    const insights = await getChildInsights(deps.db, deps.content, child, "en");
    expect(insights.totals).toMatchObject({ sessions: 0, completed: 0, ownAnswers: 0 });
    expect(insights.skills).toEqual([]);
    expect(insights.suggestions).toEqual([]);
  });

  it("counts own answers by skill and explains its offline suggestions through the graph", async () => {
    const caregiverId = await newCaregiver();
    const child = await createChild(deps.db, caregiverId, settings);
    const finished = await playOnce(caregiverId, child.id, { "forest-crossroads": "chose-left-path", disagreement: "take-turns" });
    expect(finished.status).toBe("completed");

    const insights = await getChildInsights(deps.db, deps.content, child, "en");
    expect(insights.totals).toMatchObject({ sessions: 1, completed: 1 });
    expect(insights.sessions[0]).toMatchObject({ status: "completed", storyTitle: "Tavi and the Moon Kite" });
    // Every answer of the session is an event; the off-topic one is not an own answer.
    expect(insights.sessions[0].answers).toBe(insights.totals.ownAnswers + 1);
    expect(insights.support).toEqual({ secondTries: 1, guided: 0, unsure: 0 });
    expect(insights.inputModes).toEqual({ tap: insights.totals.ownAnswers, text: 0, voice: 0 });

    const skillIds = insights.skills.map((skill) => skill.id);
    expect(skillIds).toContain("turn-taking");
    expect(insights.skills.every((skill) => skill.moments > 0 && skill.label.length > 0)).toBe(true);
    expect(insights.choices.map((choice) => choice.sceneTitle)).toContain("Two ideas, one kite");
    expect(insights.choices.every((choice) => choice.count === 1 && choice.label.length > 0)).toBe(true);
    expect(insights.vocabulary.length).toBeGreaterThan(3);

    expect(insights.suggestions.length).toBeGreaterThan(0);
    for (const suggestion of insights.suggestions) {
      expect(suggestion.id.startsWith("activity:")).toBe(true);
      expect(suggestion.minutes).toBeGreaterThan(0);
      expect(suggestion.why).toMatch(/can be practised offline with/);
    }
  });
});

describe("export and deletion", () => {
  it("exports everything of one account and nothing of another", async () => {
    const mine = await newCaregiver();
    const theirs = await newCaregiver();
    const child = await createChild(deps.db, mine, settings);
    const other = await createChild(deps.db, theirs, { ...settings, nickname: "Elsewhere" });
    await playOnce(mine, child.id, {});
    await playOnce(theirs, other.id, {});

    const data = await exportCaregiverData(deps.db, mine);
    expect(data?.format).toBe("storyturn-export/1");
    expect(data?.children).toHaveLength(1);
    const exported = data!.children[0];
    expect(exported.nickname).toBe("Insight");
    expect(exported.sessions).toHaveLength(1);
    expect(exported.sessions[0].events.length).toBeGreaterThan(3);
    expect(exported.sessions[0].events.every((event) => event.rawAudioStored === false)).toBe(true);
    expect(exported.storyMemories).toEqual([expect.objectContaining({ flag: "ribbon" })]);

    const text = JSON.stringify(data);
    expect(text).not.toContain("Elsewhere");
    expect(text).not.toContain("passwordHash");
    expect(text).not.toContain("qwertz");
  });

  it("deletes a child's activity but keeps the profile, and only for the owner", async () => {
    const owner = await newCaregiver();
    const stranger = await newCaregiver();
    const child = await createChild(deps.db, owner, settings);
    const { sessionId } = await playOnce(owner, child.id, {});

    expect(await deleteChildActivity(deps.db, stranger, child.id)).toBe(false);
    expect(await deleteChild(deps.db, stranger, child.id)).toBe(false);
    expect(await deps.db.select().from(playSessions).where(eq(playSessions.childId, child.id))).toHaveLength(1);

    expect(await deleteChildActivity(deps.db, owner, child.id)).toBe(true);
    expect(await deps.db.select().from(playSessions).where(eq(playSessions.childId, child.id))).toHaveLength(0);
    expect(await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, sessionId))).toHaveLength(0);
    expect(await deps.db.select().from(storyMemories).where(eq(storyMemories.childId, child.id))).toHaveLength(0);
    expect(await getChild(deps.db, owner, child.id)).not.toBeNull();
  });

  it("deletes an account with everything that belongs to it", async () => {
    const caregiverId = await newCaregiver();
    const child = await createChild(deps.db, caregiverId, settings);
    const { sessionId } = await playOnce(caregiverId, child.id, {});
    await deleteAccount(deps.db, caregiverId);
    expect(await exportCaregiverData(deps.db, caregiverId)).toBeNull();
    expect(await deps.db.select().from(playSessions).where(eq(playSessions.id, sessionId))).toHaveLength(0);
    expect(await deps.db.select().from(sessionEvents).where(eq(sessionEvents.sessionId, sessionId))).toHaveLength(0);
  });
});
