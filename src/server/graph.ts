/**
 * Queries over the knowledge graph, which lives in two PostgreSQL tables.
 *
 * The main one is spreading activation: start from a few scored nodes, walk
 * the edges for a hop or two with a recursive CTE, and let the score fade with
 * every step. Each reached node keeps the path that brought it there, which is
 * what makes a result explainable ("because of this scene, which practises
 * that skill").
 */
import { inArray, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { kgEdges, kgNodes } from "@/db/schema";
import type { Lang } from "@/lib/content/schema";
import type { EdgeType, NodeType } from "@/lib/graph/build";

export type Seed = { nodeId: string; score: number };

export type Step = {
  /** The node this step arrives at. */
  nodeId: string;
  edge: EdgeType;
  /** False when the edge was followed against its direction. */
  forward: boolean;
};

export type Activation = {
  nodeId: string;
  /** Sum over all paths that reach the node: several reasons count for more than one. */
  score: number;
  hops: number;
  /** Where the strongest path started. */
  seedId: string;
  /** The strongest path, from the seed to this node. Empty for a seed itself. */
  steps: Step[];
};

export type SpreadOptions = {
  maxHops?: number;
  /** Factor applied on every hop, on top of the weight of the edge. */
  decay?: number;
  /** Edge types that may be followed along their direction. Default: all. */
  forward?: readonly EdgeType[];
  /** Edge types that may be followed against their direction. Default: all. */
  backward?: readonly EdgeType[];
};

const textArray = (values: readonly string[]) =>
  values.length === 0 ? sql`ARRAY[]::text[]` : sql`ARRAY[${sql.join(values.map((value) => sql`${value}`), sql`, `)}]::text[]`;

export async function spreadActivation(db: DbOrTx, seeds: Seed[], options: SpreadOptions = {}): Promise<Activation[]> {
  if (seeds.length === 0) return [];
  const maxHops = options.maxHops ?? 2;
  const decay = options.decay ?? 0.6;
  const forward = options.forward ? sql`e.type = ANY(${textArray(options.forward)})` : sql`true`;
  const backward = options.backward ? sql`e.type = ANY(${textArray(options.backward)})` : sql`true`;
  const seedIds = textArray(seeds.map((seed) => seed.nodeId));
  const seedScores = sql`ARRAY[${sql.join(seeds.map((seed) => sql`${seed.score}`), sql`, `)}]::float8[]`;

  const result = await db.execute<{
    node_id: string;
    score: number;
    hops: number;
    path: string[];
    via: string[];
  }>(sql`
    WITH RECURSIVE walk(node_id, score, hops, path, via) AS (
      SELECT s.node_id, s.score, 0, ARRAY[s.node_id], ARRAY[]::text[]
      FROM unnest(${seedIds}, ${seedScores}) AS s(node_id, score)
      UNION ALL
      SELECT step.next_id, w.score * step.weight * ${decay}::float8, w.hops + 1, w.path || step.next_id, w.via || step.label
      FROM walk w
      CROSS JOIN LATERAL (
        SELECT e.target_id AS next_id, e.weight::float8 AS weight, '>' || e.type AS label
        FROM kg_edges e WHERE e.source_id = w.node_id AND ${forward}
        UNION ALL
        SELECT e.source_id, e.weight::float8, '<' || e.type
        FROM kg_edges e WHERE e.target_id = w.node_id AND ${backward}
      ) step
      WHERE w.hops < ${maxHops} AND step.next_id <> ALL(w.path)
    )
    SELECT DISTINCT ON (node_id)
      node_id, (sum(score) OVER (PARTITION BY node_id))::float8 AS score, hops, path, via
    FROM walk
    ORDER BY node_id, walk.score DESC, hops ASC
  `);

  return result.rows
    .map((row) => ({
      nodeId: row.node_id,
      score: Number(row.score),
      hops: Number(row.hops),
      seedId: row.path[0],
      steps: row.via.map((label, index) => ({
        nodeId: row.path[index + 1],
        edge: label.slice(1) as EdgeType,
        forward: label.startsWith(">"),
      })),
    }))
    .sort((a, b) => b.score - a.score || a.nodeId.localeCompare(b.nodeId));
}

export type NodeSummary = { id: string; type: NodeType; label: string; description: string; props: Record<string, unknown> };

export async function getNodes(db: DbOrTx, ids: string[], lang: Lang): Promise<Map<string, NodeSummary>> {
  if (ids.length === 0) return new Map();
  const rows = await db.select().from(kgNodes).where(inArray(kgNodes.id, [...new Set(ids)]));
  return new Map(
    rows.map((row) => [
      row.id,
      { id: row.id, type: row.type as NodeType, label: row.label[lang], description: row.description[lang], props: row.props },
    ]),
  );
}

export type GraphData = {
  nodes: NodeSummary[];
  edges: { source: string; target: string; type: EdgeType; weight: number }[];
};

/** The whole graph. It is small by design: reviewed content, not user data. */
export async function getGraph(db: DbOrTx, lang: Lang): Promise<GraphData> {
  const [nodes, edges] = await Promise.all([db.select().from(kgNodes), db.select().from(kgEdges)]);
  return {
    nodes: nodes.map((row) => ({
      id: row.id,
      type: row.type as NodeType,
      label: row.label[lang],
      description: row.description[lang],
      props: row.props,
    })),
    edges: edges.map((row) => ({ source: row.sourceId, target: row.targetId, type: row.type as EdgeType, weight: row.weight })),
  };
}

const EDGE_PHRASES: Record<EdgeType, [forward: string, backward: string]> = {
  HAS_SCENE: ["has the scene", "is a scene of"],
  LEADS_TO: ["leads to", "follows"],
  FEATURES: ["features", "appears in"],
  PRACTISES: ["practises", "is practised in"],
  TEACHES: ["introduces the word", "is introduced in"],
  ABOUT: ["is about", "is a theme of"],
  BUILDS_ON: ["builds on", "is a base for"],
  REINFORCED_BY: ["can be practised offline with", "is an offline way to practise"],
};

/** Turns a path into a sentence, e.g. `"Take turns" is practised in "The disagreement"`. */
export function describePath(activation: Activation, nodes: Map<string, NodeSummary>): string {
  const label = (id: string) => `“${nodes.get(id)?.label ?? id}”`;
  let previous = activation.seedId;
  const parts: string[] = [];
  for (const step of activation.steps) {
    const phrase = EDGE_PHRASES[step.edge]?.[step.forward ? 0 : 1] ?? "is linked to";
    parts.push(parts.length === 0 ? `${label(previous)} ${phrase} ${label(step.nodeId)}` : `which ${phrase} ${label(step.nodeId)}`);
    previous = step.nodeId;
  }
  return parts.join(", ");
}
