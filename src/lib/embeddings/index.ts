import { env } from "../env";
import { HashingEmbedder } from "./hash";
import type { Embedder } from "./types";

export type { Embedder } from "./types";
export { cosineSimilarity } from "./types";
export { EMBEDDING_DIMENSIONS } from "./config";

// One embedder per process: loading the model takes a few seconds, and in
// development a hot reload must not load it again.
const globalForEmbedder = globalThis as unknown as { __storyturnEmbedder?: Promise<Embedder> };

async function create(): Promise<Embedder> {
  const { EMBEDDINGS_PROVIDER, MODEL_CACHE_DIR } = env();
  if (EMBEDDINGS_PROVIDER === "hash") return new HashingEmbedder();
  // Imported lazily so the hash provider never loads ONNX Runtime.
  const { TransformersEmbedder } = await import("./transformers");
  return new TransformersEmbedder(MODEL_CACHE_DIR);
}

export function getEmbedder(): Promise<Embedder> {
  globalForEmbedder.__storyturnEmbedder ??= create();
  return globalForEmbedder.__storyturnEmbedder;
}

/** pgvector's text input format, for use in raw SQL as `${toVectorLiteral(v)}::vector`. */
export function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}
