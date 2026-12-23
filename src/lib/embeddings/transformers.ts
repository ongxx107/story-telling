import { resolve } from "node:path";
import { env as modelEnv, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";
import { EMBEDDING_DIMENSIONS } from "./config";
import type { Embedder } from "./types";

/**
 * Multilingual sentence embeddings (50+ languages, 384 dimensions) that place
 * paraphrases close together, also across languages: "to the river" and
 * "zum Fluss" land near each other.
 */
export const TRANSFORMERS_MODEL = "Xenova/paraphrase-multilingual-MiniLM-L12-v2";

const BATCH_SIZE = 32;

/**
 * Runs the model in this process on the CPU through ONNX Runtime. The weights
 * (about 120 MB, 8-bit quantised) are downloaded once into `cacheDir`; after
 * that no text leaves the machine.
 */
export class TransformersEmbedder implements Embedder {
  readonly id = `transformers:${TRANSFORMERS_MODEL}:q8`;
  private extractor: Promise<FeatureExtractionPipeline> | undefined;

  constructor(private readonly cacheDir: string) {}

  private load(): Promise<FeatureExtractionPipeline> {
    if (!this.extractor) {
      modelEnv.cacheDir = resolve(this.cacheDir);
      this.extractor = pipeline("feature-extraction", TRANSFORMERS_MODEL, { dtype: "q8" });
      // Let a failed download be retried on the next call instead of caching the rejection.
      this.extractor.catch(() => {
        this.extractor = undefined;
      });
    }
    return this.extractor;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.load();
    const vectors: number[][] = [];
    for (let start = 0; start < texts.length; start += BATCH_SIZE) {
      const batch = texts.slice(start, start + BATCH_SIZE);
      const output = await extractor(batch, { pooling: "mean", normalize: true });
      vectors.push(...(output.tolist() as number[][]));
    }
    if (vectors[0].length !== EMBEDDING_DIMENSIONS) {
      throw new Error(
        `${TRANSFORMERS_MODEL} returned ${vectors[0].length} dimensions, expected ${EMBEDDING_DIMENSIONS}`,
      );
    }
    return vectors;
  }
}
