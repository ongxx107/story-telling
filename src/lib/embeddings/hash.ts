import { normalizeText } from "../text";
import { EMBEDDING_DIMENSIONS } from "./config";
import type { Embedder } from "./types";

/** FNV-1a, 32 bit. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function features(text: string): string[] {
  const words = normalizeText(text).split(" ").filter(Boolean);
  const out: string[] = [];
  for (const word of words) {
    out.push(`w:${word}`);
    const padded = ` ${word} `;
    for (let i = 0; i + 3 <= padded.length; i++) out.push(`g:${padded.slice(i, i + 3)}`);
  }
  return out;
}

/**
 * Deterministic bag-of-n-grams embedding using the hashing trick.
 *
 * It only captures shared words and spelling, not meaning, so it is no
 * substitute for the real model. It exists so that tests, CI and an offline
 * machine can run the whole pipeline without downloading anything.
 */
export class HashingEmbedder implements Embedder {
  readonly id = "hash:fnv1a-word-trigram-v1";

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
      for (const feature of features(text)) {
        const h = hash(feature);
        // One hash picks the bucket, an independent bit picks the sign, which
        // keeps collisions from piling up in one direction.
        const sign = hash(`s:${feature}`) & 1 ? 1 : -1;
        vector[h % EMBEDDING_DIMENSIONS] += sign;
      }
      const norm = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
      return norm === 0 ? vector : vector.map((value) => value / norm);
    });
  }
}
