/**
 * Child profiles. Every function takes the caregiver id and filters by it, so
 * a profile can only be read or changed by the account it belongs to.
 */
import { and, asc, count, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { childProfiles } from "@/db/schema";
import { MAX_CHILDREN, type ChildSettings } from "@/lib/child-settings";

export type ChildProfile = typeof childProfiles.$inferSelect;

export class ChildLimitError extends Error {}

export function listChildren(db: Db, caregiverId: string): Promise<ChildProfile[]> {
  return db
    .select()
    .from(childProfiles)
    .where(eq(childProfiles.caregiverId, caregiverId))
    .orderBy(asc(childProfiles.createdAt));
}

export async function getChild(db: Db, caregiverId: string, childId: string): Promise<ChildProfile | null> {
  const [row] = await db
    .select()
    .from(childProfiles)
    .where(and(eq(childProfiles.id, childId), eq(childProfiles.caregiverId, caregiverId)));
  return row ?? null;
}

export async function createChild(db: Db, caregiverId: string, settings: ChildSettings): Promise<ChildProfile> {
  const [{ total }] = await db
    .select({ total: count() })
    .from(childProfiles)
    .where(eq(childProfiles.caregiverId, caregiverId));
  if (total >= MAX_CHILDREN) throw new ChildLimitError(`An account can hold up to ${MAX_CHILDREN} profiles.`);
  const [row] = await db
    .insert(childProfiles)
    .values({ ...settings, caregiverId })
    .returning();
  return row;
}

export async function updateChild(
  db: Db,
  caregiverId: string,
  childId: string,
  settings: ChildSettings,
): Promise<ChildProfile | null> {
  const [row] = await db
    .update(childProfiles)
    .set(settings)
    .where(and(eq(childProfiles.id, childId), eq(childProfiles.caregiverId, caregiverId)))
    .returning();
  return row ?? null;
}

/** Deletes the profile with its sessions, events and story memories (foreign keys cascade). */
export async function deleteChild(db: Db, caregiverId: string, childId: string): Promise<boolean> {
  const rows = await db
    .delete(childProfiles)
    .where(and(eq(childProfiles.id, childId), eq(childProfiles.caregiverId, caregiverId)))
    .returning({ id: childProfiles.id });
  return rows.length > 0;
}
