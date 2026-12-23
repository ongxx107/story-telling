/**
 * Indexes authored content into PostgreSQL: story rows, the example utterances
 * with their vectors, and the knowledge graph with one searchable document per
 * node and language. Safe to run again: derived tables are rebuilt in one
 * transaction, and nothing a caregiver or a play session wrote is touched.
 */
import { sql } from "drizzle-orm";
import type { Db } from "../../db/client";
import { appMeta, intentExamples, kgDocs, kgEdges, kgNodes, stories } from "../../db/schema";
import type { Embedder } from "../embeddings/types";
import { buildKnowledgeGraph } from "../graph/build";
import { hashContent } from "./hash";
import { LANGS, sceneId, type Content, type Lang } from "./schema";

export const GLOBAL_SCOPE = "global";

export type IntentExampleRow = { scope: string; intentKey: string; lang: Lang; text: string };

/** Every example utterance in the content, without duplicates inside one intent. */
export function collectIntentExamples(content: Content): IntentExampleRow[] {
  const rows: IntentExampleRow[] = [];
  const seen = new Set<string>();
  const add = (row: IntentExampleRow) => {
    const key = `${row.scope}|${row.intentKey}|${row.lang}|${row.text.trim().toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push(row);
  };

  for (const story of content.stories) {
    for (const scene of story.scenes) {
      if (scene.kind !== "question") continue;
      const scope = sceneId(story.id, scene.key);
      for (const choice of scene.choices) {
        for (const lang of LANGS) {
          // The button label is something a child may simply read out.
          add({ scope, intentKey: choice.key, lang, text: choice.label[lang] });
          for (const text of choice.examples[lang]) add({ scope, intentKey: choice.key, lang, text });
        }
      }
    }
  }
  for (const intent of content.globalIntents) {
    for (const lang of LANGS) {
      for (const text of intent.examples[lang]) add({ scope: GLOBAL_SCOPE, intentKey: intent.key, lang, text });
    }
  }
  return rows;
}

export type IndexSummary = {
  stories: number;
  intentExamples: number;
  nodes: number;
  edges: number;
  docs: number;
  embedder: string;
  contentHash: string;
};

export type IndexMeta = { embedder: string; contentHash: string };
export const INDEX_META_KEY = "index";

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export async function indexContent(db: Db, content: Content, embedder: Embedder): Promise<IndexSummary> {
  const examples = collectIntentExamples(content);
  const graph = buildKnowledgeGraph(content);
  const contentHash = hashContent(content);

  // Compute every vector before opening the transaction, so it stays short.
  const exampleVectors = await embedder.embed(examples.map((row) => row.text));
  const docVectors = await embedder.embed(graph.docs.map((doc) => doc.text));

  await db.transaction(async (tx) => {
    for (const story of content.stories) {
      const row = {
        version: story.version,
        title: story.title,
        summary: story.summary,
        ageBands: [...story.ageBands],
        estMinutes: story.estMinutes,
        contentHash: hashContent(story),
      };
      await tx.insert(stories).values({ id: story.id, ...row }).onConflictDoUpdate({ target: stories.id, set: row });
    }

    await tx.delete(intentExamples);
    for (const batch of chunk(examples.map((row, i) => ({ ...row, embedding: exampleVectors[i] })), 200)) {
      await tx.insert(intentExamples).values(batch);
    }

    // Edges and docs go with their nodes (ON DELETE CASCADE).
    await tx.delete(kgNodes);
    for (const batch of chunk(graph.nodes, 200)) await tx.insert(kgNodes).values(batch);
    for (const batch of chunk(graph.edges, 200)) await tx.insert(kgEdges).values(batch);
    for (const batch of chunk(graph.docs.map((doc, i) => ({ ...doc, embedding: docVectors[i] })), 200)) {
      await tx.insert(kgDocs).values(batch);
    }

    const meta: IndexMeta = { embedder: embedder.id, contentHash };
    await tx
      .insert(appMeta)
      .values({ key: INDEX_META_KEY, value: meta })
      .onConflictDoUpdate({ target: appMeta.key, set: { value: meta } });

    // Refresh planner statistics after the bulk reload.
    await tx.execute(sql`ANALYZE intent_examples, kg_nodes, kg_edges, kg_docs`);
  });

  return {
    stories: content.stories.length,
    intentExamples: examples.length,
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    docs: graph.docs.length,
    embedder: embedder.id,
    contentHash,
  };
}
