/**
 * Connects the pure classifier in decide.ts to pgvector: embeds the utterance
 * locally, asks PostgreSQL for the best similarity per intent, and decides.
 *
 * The utterance lives only in memory for the duration of this call. It is not
 * written to the database and not logged.
 */
import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "../../db/client";
import { appMeta } from "../../db/schema";
import { GLOBAL_SCOPE, INDEX_META_KEY, type IndexMeta } from "../content/indexer";
import { sceneId, type Lang, type QuestionScene } from "../content/schema";
import { toVectorLiteral, type Embedder } from "../embeddings";
import { decideIntent, type Candidate, type IntentDecision, type Thresholds } from "./decide";

/** Longest answer that is looked at. Anything beyond is cut off before embedding. */
export const MAX_UTTERANCE_LENGTH = 200;

/**
 * Highest cosine similarity per intent among the examples of one scene and the
 * global intents.
 *
 * This is an exact scan on purpose. The candidate set is the handful of
 * examples in scope, so there is nothing for an approximate index to speed up,
 * and a bounded classifier should not miss a neighbour.
 *
 * Only examples in the language of the session are compared. The evaluation
 * showed that short phrases collide across languages (German "geradeaus",
 * straight on, sits at 0.93 next to English "right"), and no threshold can
 * tell such a collision from a real match. Pass `null` to compare with every
 * language, which is what the evaluation does to measure the difference.
 */
export async function retrieveCandidates(
  db: DbOrTx,
  vector: number[],
  scope: string,
  lang: Lang | null,
): Promise<Candidate[]> {
  const query = toVectorLiteral(vector);
  const result = await db.execute<{ intent_key: string; scope: string; similarity: number }>(sql`
    SELECT intent_key, scope, max(1 - (embedding <=> ${query}::vector))::float8 AS similarity
    FROM intent_examples
    WHERE scope IN (${scope}, ${GLOBAL_SCOPE})
      AND (${lang}::text IS NULL OR lang = ${lang})
    GROUP BY intent_key, scope
  `);
  return result.rows.map((row) => ({
    intentKey: row.intent_key,
    scope: row.scope === GLOBAL_SCOPE ? "global" : "scene",
    similarity: Number(row.similarity),
  }));
}

export async function getIndexMeta(db: DbOrTx): Promise<IndexMeta | null> {
  const [row] = await db.select().from(appMeta).where(eq(appMeta.key, INDEX_META_KEY));
  return (row?.value as IndexMeta | undefined) ?? null;
}

export type ResolveResult = {
  decision: IntentDecision;
  candidates: Candidate[];
  /** False when the stored vectors came from a different model, so only keywords were used. */
  semantic: boolean;
};

export async function resolveUtterance(input: {
  db: DbOrTx;
  embedder: Embedder;
  utterance: string;
  storyId: string;
  scene: QuestionScene;
  lang: Lang;
  thresholds?: Thresholds;
}): Promise<ResolveResult> {
  const utterance = input.utterance.slice(0, MAX_UTTERANCE_LENGTH);
  const choices = input.scene.choices.map((choice) => ({ key: choice.key, keywords: choice.keywords }));

  // Vectors from two different models are not comparable. If the index was built
  // with another embedder, fall back to keywords rather than trust the numbers.
  const meta = await getIndexMeta(input.db);
  const semantic = meta?.embedder === input.embedder.id;

  let candidates: Candidate[] = [];
  if (semantic && utterance.trim() !== "") {
    const [vector] = await input.embedder.embed([utterance]);
    candidates = await retrieveCandidates(input.db, vector, sceneId(input.storyId, input.scene.key), input.lang);
  }

  return {
    decision: decideIntent({ utterance, choices, candidates, thresholds: input.thresholds }),
    candidates,
    semantic,
  };
}
