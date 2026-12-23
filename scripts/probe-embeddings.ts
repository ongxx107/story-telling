/**
 * Prints similarities between a few utterances, to eyeball what the embedding
 * model does before trusting it. Usage: npx tsx scripts/probe-embeddings.ts
 */
import "./load-env";
import { cosineSimilarity, getEmbedder } from "../src/lib/embeddings";

const pairs: [string, string][] = [
  ["to the river", "zum Fluss"],
  ["let's go left", "I want to go to the river"],
  ["let's go left", "up the hill"],
  ["I like the one with the water", "to the river"],
  ["I like the one with the water", "up the hill"],
  ["can we climb the mountain", "up the hill"],
  ["can we climb the mountain", "to the river"],
  ["I like pizza", "to the river"],
  ["I like pizza", "up the hill"],
  ["banana", "left"],
  ["I want my mummy", "I want my mom"],
  ["I want my mummy", "to the river"],
  ["ich habe Angst", "I'm scared"],
  ["sag das nochmal", "can you repeat that"],
  ["they should both get a go", "take turns"],
  ["they should both get a go", "use both ideas"],
];

async function main() {
  const embedder = await getEmbedder();
  console.log("embedder:", embedder.id);
  const started = performance.now();
  const texts = [...new Set(pairs.flat())];
  const vectors = await embedder.embed(texts);
  console.log(`embedded ${texts.length} texts in ${Math.round(performance.now() - started)} ms, dim ${vectors[0].length}`);
  const byText = new Map(texts.map((text, i) => [text, vectors[i]]));
  for (const [a, b] of pairs) {
    const similarity = cosineSimilarity(byText.get(a)!, byText.get(b)!);
    console.log(similarity.toFixed(3), "|", a, "<->", b);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
