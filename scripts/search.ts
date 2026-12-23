/**
 * Tries the hybrid search from the command line:
 *   npx tsx scripts/search.ts "what helps a shy child say hello"
 *   npx tsx scripts/search.ts "Streit lösen" --lang de --type activity
 */
import "./load-env";
import { closeDb, getDb } from "../src/db/client";
import { isLang } from "../src/lib/content/schema";
import { getEmbedder } from "../src/lib/embeddings";
import { hybridSearch, isNodeType } from "../src/server/search";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main() {
  const query = process.argv[2];
  if (!query || query.startsWith("--")) throw new Error('Usage: tsx scripts/search.ts "<query>" [--lang en|de] [--type skill]');
  const lang = option("lang") ?? "en";
  const type = option("type");
  const result = await hybridSearch(getDb(), await getEmbedder(), {
    query,
    lang: isLang(lang) ? lang : "en",
    types: type && isNodeType(type) ? [type] : undefined,
  });
  console.log(`"${result.query}"${result.semantic ? "" : " (words only: the index was built with another embedder)"}`);
  for (const hit of result.hits) {
    console.log(`  ${hit.score.toFixed(2)}  ${hit.node.type.padEnd(9)} ${hit.node.label}`);
    console.log(`        ${hit.why}`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(closeDb);
