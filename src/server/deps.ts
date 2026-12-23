import { getDb } from "@/db/client";
import { getContent } from "@/lib/content";
import { getEmbedder } from "@/lib/embeddings";
import type { PlayDeps } from "./play";

/** The real database, embedder and content, for pages, actions and route handlers. */
export async function getPlayDeps(): Promise<PlayDeps> {
  return { db: getDb(), embedder: await getEmbedder(), content: getContent() };
}
