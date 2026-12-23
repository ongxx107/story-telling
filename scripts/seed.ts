/**
 * Validates content/ and indexes it into PostgreSQL.
 * Usage: npm run db:seed
 */
import "./load-env";
import { closeDb, getDb } from "../src/db/client";
import { getContent } from "../src/lib/content";
import { indexContent } from "../src/lib/content/indexer";
import { getEmbedder } from "../src/lib/embeddings";

async function main() {
  const content = getContent();
  console.log(`Content is valid: ${content.stories.length} story, ${content.ontology.skills.length} skills, ${content.ontology.words.length} words.`);

  const embedder = await getEmbedder();
  console.log(`Embedding with ${embedder.id} (the first run downloads the model) ...`);

  const started = performance.now();
  const summary = await indexContent(getDb(), content, embedder);
  console.log(`Indexed in ${((performance.now() - started) / 1000).toFixed(1)} s:`, summary);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(closeDb);
