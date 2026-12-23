/**
 * Measures the bounded intent classifier on held-out utterances and sweeps the
 * thresholds. Needs a seeded database: npm run db:seed && npm run eval:intents
 *
 * The number that matters most is "wrong route": an answer sent to a choice or
 * intent it should not have reached. "missed" answers only cost a friendly
 * "tap a picture", so the thresholds are set to keep wrong routes near zero.
 *
 * Pass --explain to list the stored examples nearest to each unexpected result,
 * and --all-languages to compare with examples of both languages instead of
 * only the language of the session.
 *
 * As a regression gate (used in CI), the run fails when the defaults do worse than
 *   --max-wrong-route=<percent>   and/or   --min-correct=<percent>
 */
import "./load-env";
import { sql } from "drizzle-orm";
import { globalCases, NO_MATCH, offTopic, sceneCases, type IntentCase } from "../evals/intent-cases";
import { closeDb, getDb } from "../src/db/client";
import { getContent, getScene } from "../src/lib/content";
import { sceneId, type QuestionScene } from "../src/lib/content/schema";
import { GLOBAL_SCOPE } from "../src/lib/content/indexer";
import { getEmbedder, toVectorLiteral } from "../src/lib/embeddings";
import { decideIntent, DEFAULT_THRESHOLDS, type Candidate, type IntentDecision, type Thresholds } from "../src/lib/intent/decide";
import { retrieveCandidates } from "../src/lib/intent/resolve";

type Prepared = {
  testCase: IntentCase;
  scene: QuestionScene;
  scope: string;
  vector: number[];
  candidates: Candidate[];
  group: "scene" | "global" | "off-topic";
};

function label(decision: IntentDecision): string {
  if (decision.kind === "choice") return decision.choiceKey;
  if (decision.kind === "global") return decision.intent;
  return NO_MATCH;
}

type Failure = { line: string; item: Prepared };
type Score = { total: number; correct: number; missed: number; wrongRoute: number; failures: Failure[] };

function score(prepared: Prepared[], thresholds: Thresholds): Score {
  const result: Score = { total: prepared.length, correct: 0, missed: 0, wrongRoute: 0, failures: [] };
  for (const item of prepared) {
    const { testCase, scene, candidates } = item;
    const decision = decideIntent({
      utterance: testCase.text,
      choices: scene.choices.map((choice) => ({ key: choice.key, keywords: choice.keywords })),
      candidates,
      thresholds,
    });
    const got = label(decision);
    const acceptable = [testCase.expect, ...(testCase.alsoOk ?? [])];
    if (acceptable.includes(got)) {
      result.correct++;
    } else if (got === NO_MATCH) {
      result.missed++;
      result.failures.push({ item, line: `missed       ${testCase.scene} [${testCase.lang}] "${testCase.text}" -> none (wanted ${testCase.expect})` });
    } else {
      result.wrongRoute++;
      const similarity = decision.kind === "no-match" ? "" : ` via ${decision.method} ${decision.similarity?.toFixed(2) ?? ""}`;
      result.failures.push({ item, line: `WRONG ROUTE  ${testCase.scene} [${testCase.lang}] "${testCase.text}" -> ${got}${similarity} (wanted ${testCase.expect})` });
    }
  }
  return result;
}

const pct = (part: number, total: number) => `${((100 * part) / Math.max(total, 1)).toFixed(1)}%`.padStart(6);

async function main() {
  const content = getContent();
  const story = content.stories[0];
  const embedder = await getEmbedder();
  const db = getDb();
  const allLanguages = process.argv.includes("--all-languages");

  const clarifyScenes = story.scenes.filter(
    (scene): scene is QuestionScene => scene.kind === "question" && scene.fallback.mode === "clarify",
  );
  const all: { testCase: IntentCase; group: Prepared["group"] }[] = [
    ...sceneCases.map((testCase) => ({ testCase, group: "scene" as const })),
    ...globalCases.map((testCase) => ({ testCase, group: "global" as const })),
    ...clarifyScenes.flatMap((scene) =>
      offTopic.map(([lang, text]) => ({ testCase: { scene: scene.key, lang, text, expect: NO_MATCH }, group: "off-topic" as const })),
    ),
  ];

  const vectors = await embedder.embed(all.map(({ testCase }) => testCase.text));
  const prepared: Prepared[] = [];
  for (const [i, { testCase, group }] of all.entries()) {
    const scene = getScene(story, testCase.scene) as QuestionScene;
    const scope = sceneId(story.id, scene.key);
    const candidates = await retrieveCandidates(db, vectors[i], scope, allLanguages ? null : testCase.lang);
    prepared.push({ testCase, scene, scope, vector: vectors[i], candidates, group });
  }

  console.log(`embedder: ${embedder.id}`);
  console.log(`compared with: ${allLanguages ? "examples of every language" : "examples in the language of the session"}`);
  console.log(`cases: ${prepared.length} (${sceneCases.length} scene answers, ${globalCases.length} global intents, ${prepared.length - sceneCases.length - globalCases.length} off-topic)\n`);

  const row = (label: string, thresholds: Thresholds) => {
    const s = score(prepared, thresholds);
    const isDefault = JSON.stringify(thresholds) === JSON.stringify(DEFAULT_THRESHOLDS);
    console.log(`  ${label} | ${pct(s.correct, s.total)}  ${pct(s.missed, s.total)}  ${pct(s.wrongRoute, s.total)}${isDefault ? "  <- default" : ""}`);
  };

  console.log(`Threshold sweep, all cases, margin ${DEFAULT_THRESHOLDS.margin}`);
  console.log("  choice global | correct  missed  wrong-route");
  for (const choice of [0.6, 0.65, 0.7, 0.75]) {
    for (const global of [0.5, 0.55, 0.6, 0.65]) {
      row(`  ${choice.toFixed(2)}   ${global.toFixed(2)}`, { ...DEFAULT_THRESHOLDS, choice, global });
    }
  }
  console.log(`\nMargin sweep, choice ${DEFAULT_THRESHOLDS.choice}, global ${DEFAULT_THRESHOLDS.global}`);
  console.log("         margin | correct  missed  wrong-route");
  for (const margin of [0, 0.04, 0.08, 0.12, 0.16]) {
    row(`         ${margin.toFixed(2)}`, { ...DEFAULT_THRESHOLDS, margin });
  }

  console.log(`\nWith the default thresholds ${JSON.stringify(DEFAULT_THRESHOLDS)}`);
  for (const group of ["scene", "global", "off-topic"] as const) {
    const s = score(prepared.filter((item) => item.group === group), DEFAULT_THRESHOLDS);
    console.log(`  ${group.padEnd(10)} n=${String(s.total).padStart(3)}  correct ${pct(s.correct, s.total)}  missed ${pct(s.missed, s.total)}  wrong-route ${pct(s.wrongRoute, s.total)}`);
  }
  for (const lang of ["en", "de"] as const) {
    const s = score(prepared.filter((item) => item.testCase.lang === lang), DEFAULT_THRESHOLDS);
    console.log(`  lang ${lang}    n=${String(s.total).padStart(3)}  correct ${pct(s.correct, s.total)}  missed ${pct(s.missed, s.total)}  wrong-route ${pct(s.wrongRoute, s.total)}`);
  }

  const overall = score(prepared, DEFAULT_THRESHOLDS);
  console.log(`\nNot as expected (${overall.failures.length}):`);
  const explain = process.argv.includes("--explain");
  for (const failure of overall.failures.sort((a, b) => a.line.localeCompare(b.line))) {
    console.log(`  ${failure.line}`);
    if (!explain) continue;
    const query = toVectorLiteral(failure.item.vector);
    const nearest = await db.execute<{ intent_key: string; lang: string; text: string; similarity: number }>(sql`
      SELECT intent_key, lang, text, (1 - (embedding <=> ${query}::vector))::float8 AS similarity
      FROM intent_examples
      WHERE scope IN (${failure.item.scope}, ${GLOBAL_SCOPE})
        AND (${allLanguages} OR lang = ${failure.item.testCase.lang})
      ORDER BY embedding <=> ${query}::vector
      LIMIT 4
    `);
    for (const row of nearest.rows) {
      console.log(`      ${Number(row.similarity).toFixed(3)}  ${row.intent_key.padEnd(18)} [${row.lang}] ${row.text}`);
    }
  }

  const limit = (flag: string) => {
    const arg = process.argv.find((value) => value.startsWith(`--${flag}=`));
    if (!arg) return null;
    const value = Number(arg.slice(flag.length + 3));
    if (!Number.isFinite(value)) throw new Error(`--${flag} needs a number, for example --${flag}=2`);
    return value;
  };
  const maxWrongRoute = limit("max-wrong-route");
  const minCorrect = limit("min-correct");
  const wrongRoute = (100 * overall.wrongRoute) / overall.total;
  const correct = (100 * overall.correct) / overall.total;
  if (maxWrongRoute !== null && wrongRoute > maxWrongRoute) {
    console.error(`
Gate failed: wrong-route is ${wrongRoute.toFixed(1)}%, the limit is ${maxWrongRoute}%.`);
    process.exitCode = 1;
  }
  if (minCorrect !== null && correct < minCorrect) {
    console.error(`
Gate failed: correct is ${correct.toFixed(1)}%, at least ${minCorrect}% is required.`);
    process.exitCode = 1;
  }
  if ((maxWrongRoute !== null || minCorrect !== null) && !process.exitCode) {
    console.log(`
Gate passed: correct ${correct.toFixed(1)}%, wrong-route ${wrongRoute.toFixed(1)}%.`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(closeDb);
