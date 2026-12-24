/**
 * A fast yes or no for the proxy: does this profile or play session exist and
 * belong to the account behind this session token?
 *
 * One query on primary keys and the token index, and it reads no content. It
 * only decides whether a 404 can be sent before a page starts to stream. The
 * pages and services still run their own queries scoped to the account, so
 * nothing relies on this answer for access control.
 */
import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import type { OwnedResource } from "@/lib/owned-routes";
import { hashToken } from "./auth/token";

export type Ownership =
  /** The session is valid and the resource belongs to its account. */
  | "owned"
  /** The session is valid, but the resource does not exist or belongs to another account. */
  | "not-owned"
  /** The token is unknown or expired, so nothing can be said about the resource. */
  | "signed-out";

/** `resource.id` has to be a UUID (see `isUuid`): PostgreSQL rejects the query otherwise. */
export async function checkOwnership(db: Db, token: string, resource: OwnedResource): Promise<Ownership> {
  // Written out with aliases: the inner queries refer to the session row of the outer one.
  const owned =
    resource.kind === "child"
      ? sql`EXISTS (
          SELECT 1 FROM child_profiles c
          WHERE c.id = ${resource.id}::uuid AND c.caregiver_id = s.caregiver_id)`
      : sql`EXISTS (
          SELECT 1 FROM play_sessions p
          JOIN child_profiles c ON c.id = p.child_id
          WHERE p.id = ${resource.id}::uuid AND c.caregiver_id = s.caregiver_id)`;

  const result = await db.execute<{ owned: boolean }>(sql`
    SELECT ${owned} AS owned
    FROM auth_sessions s
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()
  `);
  const row = result.rows[0];
  if (!row) return "signed-out";
  return row.owned ? "owned" : "not-owned";
}
