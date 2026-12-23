/**
 * Export and deletion. A caregiver can take everything out as JSON and can
 * delete a child's activity, a profile or the whole account at any time.
 * Deletions are real: rows are removed, and foreign keys cascade.
 */
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { caregivers, childProfiles, playSessions, sessionEvents, storyMemories } from "@/db/schema";

function without<T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
}

export async function exportCaregiverData(db: Db, caregiverId: string) {
  const [account] = await db
    .select({ email: caregivers.email, createdAt: caregivers.createdAt, exportedAt: sql<string>`now()` })
    .from(caregivers)
    .where(eq(caregivers.id, caregiverId));
  if (!account) return null;

  const children = await db.select().from(childProfiles).where(eq(childProfiles.caregiverId, caregiverId)).orderBy(asc(childProfiles.createdAt));
  const childIds = children.map((child) => child.id);
  const sessions = childIds.length
    ? await db.select().from(playSessions).where(inArray(playSessions.childId, childIds)).orderBy(asc(playSessions.startedAt))
    : [];
  const sessionIds = sessions.map((session) => session.id);
  const events = sessionIds.length
    ? await db.select().from(sessionEvents).where(inArray(sessionEvents.sessionId, sessionIds)).orderBy(asc(sessionEvents.id))
    : [];
  const memories = childIds.length ? await db.select().from(storyMemories).where(inArray(storyMemories.childId, childIds)) : [];

  return {
    format: "storyturn-export/1",
    exportedAt: account.exportedAt,
    note: "This is everything stored for this account. There are no recordings and no transcripts: the app never stores what was said.",
    account: { email: account.email, createdAt: account.createdAt },
    children: children.map((profile) => ({
      ...without(profile, "caregiverId"),
      storyMemories: memories
        .filter((memory) => memory.childId === profile.id)
        .map((memory) => without(memory, "childId")),
      sessions: sessions
        .filter((session) => session.childId === profile.id)
        .map((session) => ({
          ...without(session, "childId"),
          events: events
            .filter((event) => event.sessionId === session.id)
            .map((event) => without(event, "sessionId", "id")),
        })),
    })),
  };
}

/** Removes sessions, events and story memories of one child, and keeps the profile. */
export async function deleteChildActivity(db: Db, caregiverId: string, childId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [child] = await tx
      .select({ id: childProfiles.id })
      .from(childProfiles)
      .where(and(eq(childProfiles.id, childId), eq(childProfiles.caregiverId, caregiverId)));
    if (!child) return false;
    await tx.delete(playSessions).where(eq(playSessions.childId, child.id));
    await tx.delete(storyMemories).where(eq(storyMemories.childId, child.id));
    return true;
  });
}

/** Removes the account with every profile, session, event and login session. */
export async function deleteAccount(db: Db, caregiverId: string): Promise<void> {
  await db.delete(caregivers).where(eq(caregivers.id, caregiverId));
}
