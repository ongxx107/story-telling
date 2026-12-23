import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../lib/env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
/** A database handle or an open transaction, for helpers that work inside either. */
export type DbOrTx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

type Handle = { pool: Pool; db: Db };

// Reuse one pool across hot reloads in development instead of leaking a new one each time.
const globalForDb = globalThis as unknown as { __storyturnDb?: Handle };

function create(): Handle {
  const pool = new Pool({ connectionString: env().DATABASE_URL, max: 10 });
  return { pool, db: drizzle(pool, { schema }) };
}

export function getDb(): Db {
  globalForDb.__storyturnDb ??= create();
  return globalForDb.__storyturnDb.db;
}

/** Closes the pool. Scripts call this so the process can exit. */
export async function closeDb(): Promise<void> {
  const handle = globalForDb.__storyturnDb;
  globalForDb.__storyturnDb = undefined;
  await handle?.pool.end();
}

export { schema };
