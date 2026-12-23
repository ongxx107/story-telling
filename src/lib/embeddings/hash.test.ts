import { describe, expect, it } from "vitest";
import { EMBEDDING_DIMENSIONS } from "./config";
import { HashingEmbedder } from "./hash";
import { cosineSimilarity } from "./types";

describe("HashingEmbedder", () => {
  const embedder = new HashingEmbedder();

  it("returns unit vectors of the configured size", async () => {
    const [vector] = await embedder.embed(["to the river"]);
    expect(vector).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(Math.hypot(...vector)).toBeCloseTo(1, 6);
  });

  it("is deterministic and ignores case and punctuation", async () => {
    const [a, b] = await embedder.embed(["To the river!", "to the river"]);
    expect(cosineSimilarity(a, b)).toBeCloseTo(1, 6);
  });

  it("puts texts that share words closer than unrelated ones", async () => {
    const [query, near, far] = await embedder.embed(["down to the river", "to the river", "up the hill"]);
    expect(cosineSimilarity(query, near)).toBeGreaterThan(cosineSimilarity(query, far));
  });

  it("does not divide by zero on empty input", async () => {
    const [vector] = await embedder.embed([""]);
    expect(vector.every(Number.isFinite)).toBe(true);
  });
});
