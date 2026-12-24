/** The proxy's fast check for a 404, against a real database. */
import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb } from "@/db/client";
import { authSessions, caregivers } from "@/db/schema";
import type { ChildSettings } from "@/lib/child-settings";
import { getContent } from "@/lib/content";
import { getEmbedder } from "@/lib/embeddings";
import { hashToken } from "@/server/auth/token";
import { createChild } from "@/server/children";
import { checkOwnership } from "@/server/ownership";
import { startSession, type PlayDeps } from "@/server/play";

const settings: ChildSettings = {
  nickname: "Owner",
  avatar: "bear",
  ageBand: "5-6",
  storyLanguage: "en",
  sessionMinutes: 10,
  dailyMinutes: 60,
  narrationEnabled: true,
  voiceInputEnabled: false,
  continuityEnabled: false,
};

type Account = { token: string; childId: string; sessionId: string };

let deps: PlayDeps;
const caregiverIds: string[] = [];
let mine: Account;
let theirs: Account;

/** An account with a signed-in session, one profile and one play session. */
async function newAccount(): Promise<Account> {
  const [caregiver] = await deps.db
    .insert(caregivers)
    .values({ email: `test-${randomUUID()}@example.test`, passwordHash: "not-a-real-hash" })
    .returning({ id: caregivers.id });
  caregiverIds.push(caregiver.id);

  const token = randomBytes(32).toString("base64url");
  await deps.db
    .insert(authSessions)
    .values({ tokenHash: hashToken(token), caregiverId: caregiver.id, expiresAt: sql`now() + interval '1 hour'` });

  const child = await createChild(deps.db, caregiver.id, settings);
  const turn = await startSession(deps, { caregiverId: caregiver.id, childId: child.id, storyId: "moon-kite" });
  return { token, childId: child.id, sessionId: turn.sessionId };
}

beforeAll(async () => {
  deps = { db: getDb(), embedder: await getEmbedder(), content: getContent() };
  mine = await newAccount();
  theirs = await newAccount();
});

afterAll(async () => {
  for (const id of caregiverIds) await deps.db.delete(caregivers).where(eq(caregivers.id, id));
  await closeDb();
});

describe("checkOwnership", () => {
  it("recognises the account's own profile and play session", async () => {
    expect(await checkOwnership(deps.db, mine.token, { kind: "child", id: mine.childId })).toBe("owned");
    expect(await checkOwnership(deps.db, mine.token, { kind: "play-session", id: mine.sessionId })).toBe("owned");
  });

  it("does not tell another account's profile or session apart from one that does not exist", async () => {
    expect(await checkOwnership(deps.db, mine.token, { kind: "child", id: theirs.childId })).toBe("not-owned");
    expect(await checkOwnership(deps.db, mine.token, { kind: "play-session", id: theirs.sessionId })).toBe("not-owned");
    expect(await checkOwnership(deps.db, mine.token, { kind: "child", id: randomUUID() })).toBe("not-owned");
    expect(await checkOwnership(deps.db, mine.token, { kind: "play-session", id: randomUUID() })).toBe("not-owned");
  });

  it("keeps profiles and play sessions apart", async () => {
    expect(await checkOwnership(deps.db, mine.token, { kind: "play-session", id: mine.childId })).toBe("not-owned");
    expect(await checkOwnership(deps.db, mine.token, { kind: "child", id: mine.sessionId })).toBe("not-owned");
  });

  it("says nothing about a resource for an unknown or expired session", async () => {
    const unknown = randomBytes(32).toString("base64url");
    expect(await checkOwnership(deps.db, unknown, { kind: "child", id: mine.childId })).toBe("signed-out");

    const expired = randomBytes(32).toString("base64url");
    await deps.db
      .insert(authSessions)
      .values({ tokenHash: hashToken(expired), caregiverId: caregiverIds[0], expiresAt: sql`now() - interval '1 minute'` });
    expect(await checkOwnership(deps.db, expired, { kind: "child", id: mine.childId })).toBe("signed-out");
    expect(await checkOwnership(deps.db, expired, { kind: "child", id: randomUUID() })).toBe("signed-out");
  });
});
