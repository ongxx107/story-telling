import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgres://storyturn:storyturn@localhost:5433/storyturn"),
  EMBEDDINGS_PROVIDER: z.enum(["transformers", "hash"]).default("transformers"),
  MODEL_CACHE_DIR: z.string().min(1).default(".cache/models"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated environment, with defaults that match docker-compose.yml. */
export function env(): Env {
  cached ??= schema.parse({
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    EMBEDDINGS_PROVIDER: process.env.EMBEDDINGS_PROVIDER || undefined,
    MODEL_CACHE_DIR: process.env.MODEL_CACHE_DIR || undefined,
  });
  return cached;
}
