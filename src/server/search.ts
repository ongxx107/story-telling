/**
 * Hybrid search over the knowledge graph, in three steps inside PostgreSQL:
 *
 *  1. Vector search (pgvector, HNSW, cosine) finds texts close in meaning, in
 *     either language: a German question finds English content and back.
 *  2. Full-text search (tsvector, GIN) finds texts that contain the words.
 *  3. Reciprocal rank fusion merges the two rankings without having to compare
 *     their scores.
 *
 * The best hits then seed a walk over the graph, which adds related nodes that
 * matched neither way, each with the path that explains it.
 */
import { sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import type { Lang } from "@/lib/content/schema";
import { toVectorLiteral, type Embedder } from "@/lib/embeddings";
import { NODE_TYPES, type NodeType } from "@/lib/graph/build";
import { getIndexMeta } from "@/lib/intent/resolve";
import { describePath, getNodes, spreadActivation, type NodeSummary } from "./graph";

/** The usual constant of reciprocal rank fusion: 1 / (60 + rank). */
const RRF_K = 60;
/** Vector hits below this cosine similarity are noise for sentences this short. */
const MIN_SIMILARITY = 0.3;
const CANDIDATES = 24;
const SEEDS = 4;
/** How much a node reached only through the graph counts next to a direct hit. */
const GRAPH_WEIGHT = 0.5;
export const MAX_QUERY_LENGTH = 200;

export type SearchHit = {
  node: NodeSummary;
  /** 0..1, relative to the best hit of this search. */
  score: number;
  /** "direct" matched the query itself, "graph" is related to something that did. */
  via: "direct" | "graph";
  similarity: number | null;
  matchedWords: boolean;
  why: string;
};

export type SearchResult = {
  query: string;
  hits: SearchHit[];
  /** False when the stored vectors came from another model and only words were compared. */
  semantic: boolean;
};

export function isNodeType(value: string): value is NodeType {
  return (NODE_TYPES as readonly string[]).includes(value);
}

type FusedRow = { node_id: string; score: number; similarity: number | null; text_rank: number | null };

async function fuse(db: DbOrTx, query: string, vector: number[] | null): Promise<FusedRow[]> {
  const embedding = vector ? sql`${toVectorLiteral(vector)}::vector` : sql`NULL::vector`;
  const result = await db.execute<FusedRow>(sql`
    WITH words AS (
      -- "to_tsquery" would require every word. Turning AND into OR lets a
      -- question match on some of its words, and ranking sorts out the rest.
      SELECT replace(plainto_tsquery('english', ${query})::text, '&', '|')::tsquery AS en,
             replace(plainto_tsquery('german', ${query})::text, '&', '|')::tsquery AS de
    ),
    nearest AS (
      SELECT node_id, embedding <=> ${embedding} AS distance
      FROM kg_docs
      WHERE ${vector !== null}
      ORDER BY embedding <=> ${embedding}
      LIMIT ${CANDIDATES * 2}
    ),
    by_meaning AS (
      SELECT node_id, 1 - min(distance) AS similarity, row_number() OVER (ORDER BY min(distance)) AS rank
      FROM nearest
      GROUP BY node_id
      HAVING 1 - min(distance) >= ${MIN_SIMILARITY}
    ),
    by_words AS (
      SELECT d.node_id, row_number() OVER (ORDER BY max(ts_rank_cd(d.tsv, q.query)) DESC) AS rank
      FROM kg_docs d
      CROSS JOIN words
      CROSS JOIN LATERAL (SELECT CASE WHEN d.lang = 'de' THEN words.de ELSE words.en END AS query) q
      WHERE d.tsv @@ q.query
      GROUP BY d.node_id
    )
    SELECT coalesce(m.node_id, w.node_id) AS node_id,
           (coalesce(1.0 / (${RRF_K} + m.rank), 0) + coalesce(1.0 / (${RRF_K} + w.rank), 0))::float8 AS score,
           m.similarity::float8 AS similarity,
           w.rank::int AS text_rank
    FROM by_meaning m
    FULL OUTER JOIN by_words w ON w.node_id = m.node_id
    ORDER BY score DESC, node_id
    LIMIT ${CANDIDATES}
  `);
  return result.rows;
}

function directReason(row: FusedRow): string {
  const similarity = row.similarity === null ? null : Number(row.similarity).toFixed(2);
  if (similarity && row.text_rank !== null) return `Contains your words and is close in meaning (${similarity})`;
  if (similarity) return `Close in meaning (${similarity})`;
  return "Contains your words";
}

export async function hybridSearch(
  db: DbOrTx,
  embedder: Embedder,
  input: { query: string; lang: Lang; limit?: number; types?: NodeType[]; expand?: boolean },
): Promise<SearchResult> {
  const query = input.query.trim().slice(0, MAX_QUERY_LENGTH);
  const limit = Math.min(Math.max(input.limit ?? 10, 1), 30);
  if (query === "") return { query, hits: [], semantic: true };

  // Vectors of two different models cannot be compared: fall back to words only.
  const semantic = (await getIndexMeta(db))?.embedder === embedder.id;
  const vector = semantic ? (await embedder.embed([query]))[0] : null;
  const fused = await fuse(db, query, vector);
  if (fused.length === 0) return { query, hits: [], semantic };

  const best = Number(fused[0].score);
  const direct = new Map(fused.map((row) => [row.node_id, { row, score: Number(row.score) / best }]));

  const seeds = fused.slice(0, SEEDS).map((row) => ({ nodeId: row.node_id, score: Number(row.score) / best }));
  const reached = input.expand === false ? [] : await spreadActivation(db, seeds, { maxHops: 2, decay: 0.5 });
  const related = reached.filter((activation) => activation.hops > 0 && !direct.has(activation.nodeId));

  const pathNodes = related.flatMap((activation) => [activation.seedId, ...activation.steps.map((step) => step.nodeId)]);
  const nodes = await getNodes(db, [...direct.keys(), ...pathNodes], input.lang);

  const hits: SearchHit[] = [];
  for (const [id, { row, score }] of direct) {
    const node = nodes.get(id);
    if (!node) continue;
    hits.push({
      node,
      score,
      via: "direct",
      similarity: row.similarity === null ? null : Number(row.similarity),
      matchedWords: row.text_rank !== null,
      why: directReason(row),
    });
  }
  for (const activation of related) {
    const node = nodes.get(activation.nodeId);
    if (!node) continue;
    hits.push({
      node,
      score: Math.min(1, activation.score) * GRAPH_WEIGHT,
      via: "graph",
      similarity: null,
      matchedWords: false,
      why: `Related: ${describePath(activation, nodes)}`,
    });
  }

  const wanted = input.types?.length ? new Set<string>(input.types) : null;
  return {
    query,
    semantic,
    hits: hits
      .filter((hit) => !wanted || wanted.has(hit.node.type))
      .sort((a, b) => b.score - a.score || a.node.id.localeCompare(b.node.id))
      .slice(0, limit),
  };
}
