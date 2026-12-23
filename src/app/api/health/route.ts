import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db/client";
import { getIndexMeta } from "@/lib/intent/resolve";

/**
 * Liveness and readiness in one: GET /api/health
 * 200 when the database answers and the content has been indexed, 503 otherwise.
 * Used by the container health check; it says nothing about accounts or usage.
 */
export async function GET() {
  // Never answer this from a prerender: it has to reflect the running system.
  await connection();
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    const index = await getIndexMeta(db);
    if (!index) return Response.json({ status: "not-indexed", database: true, indexed: false }, { status: 503 });
    return Response.json({ status: "ok", database: true, indexed: true, contentHash: index.contentHash, embedder: index.embedder });
  } catch {
    return Response.json({ status: "database-unavailable", database: false, indexed: false }, { status: 503 });
  }
}
