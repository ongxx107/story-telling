/**
 * Caregiver sessions: a random token in an HttpOnly cookie, and its SHA-256 in
 * the database. Expiry is compared by PostgreSQL, so rendering never reads the
 * clock, and a stolen database dump does not contain usable tokens.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db/client";
import { authSessions, caregivers } from "@/db/schema";
import { env } from "@/lib/env";

export const SESSION_COOKIE = "storyturn_session";
const SESSION_DAYS = 30;

export type Caregiver = { id: string; email: string };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createAuthSession(caregiverId: string): Promise<void> {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  await db.delete(authSessions).where(lt(authSessions.expiresAt, sql`now()`));
  await db.insert(authSessions).values({
    tokenHash: hashToken(token),
    caregiverId,
    expiresAt: sql`now() + make_interval(days => ${SESSION_DAYS})`,
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env().SESSION_COOKIE_SECURE,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroyAuthSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await getDb().delete(authSessions).where(eq(authSessions.tokenHash, hashToken(token)));
  store.delete(SESSION_COOKIE);
}

/** The signed-in caregiver, or null. Looked up once per request. */
export const getCurrentCaregiver = cache(async (): Promise<Caregiver | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await getDb()
    .select({ id: caregivers.id, email: caregivers.email })
    .from(authSessions)
    .innerJoin(caregivers, eq(caregivers.id, authSessions.caregiverId))
    .where(and(eq(authSessions.tokenHash, hashToken(token)), gt(authSessions.expiresAt, sql`now()`)));
  return row ?? null;
});

/** For pages and actions that only make sense when signed in. */
export async function requireCaregiver(): Promise<Caregiver> {
  const caregiver = await getCurrentCaregiver();
  if (!caregiver) redirect("/login");
  return caregiver;
}
