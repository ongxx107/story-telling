/**
 * The bounded intent classifier, as pure functions.
 *
 * A spoken or typed answer is never interpreted freely. It is compared with
 * the reviewed example utterances of the current scene's choices and of the
 * global intents, and it either lands on one of them with enough confidence or
 * on "no match". The caller then says a reply that was written in advance.
 */
import type { GlobalIntentKey, Lang, LocalizedList } from "../content/schema";
import { GLOBAL_INTENT_KEYS, LANGS } from "../content/schema";
import { containsPhrase, tokenize } from "../text";

export type Candidate = {
  intentKey: string;
  /** Whether this is one of the scene's choices or a global intent. */
  scope: "scene" | "global";
  /** Highest cosine similarity between the utterance and any example of the intent. */
  similarity: number;
};

export type Thresholds = {
  /**
   * Minimum similarity for a scene choice. Strict, because a wrong choice moves
   * the story somewhere the child did not ask to go and records a skill that
   * was not shown.
   */
  choice: number;
  /**
   * Minimum similarity for a global intent. More lenient, because the worst a
   * wrong one does is repeat the question or pause the story, while a missed
   * "stop" or "I want my mum" leaves a child unheard.
   */
  global: number;
  /** Minimum lead over the runner-up, otherwise the answer counts as ambiguous. */
  margin: number;
  /**
   * Similarity at which "stop" and "I want my grown-up" win outright, before
   * keywords are considered. They matter more than staying in the story.
   */
  priority: number;
};

/** Calibrated with `npm run eval:intents`; see docs/INTENT-MATCHING.md. */
export const DEFAULT_THRESHOLDS: Thresholds = { choice: 0.7, global: 0.55, margin: 0.08, priority: 0.75 };

const PRIORITY_INTENTS: readonly string[] = ["stop", "grown-up"] satisfies GlobalIntentKey[];

export type IntentDecision =
  | { kind: "choice"; choiceKey: string; method: "keyword" | "semantic"; similarity: number | null }
  | { kind: "global"; intent: GlobalIntentKey; method: "semantic"; similarity: number }
  | { kind: "no-match"; reason: "empty" | "low-confidence" | "ambiguous" };

export function isGlobalIntentKey(value: string): value is GlobalIntentKey {
  return (GLOBAL_INTENT_KEYS as readonly string[]).includes(value);
}

export type KeywordChoice = { key: string; keywords?: LocalizedList };

/**
 * Returns the one choice whose keywords occur in the utterance, or null when
 * none or several do. Keywords of every language are tried, because a child
 * practising a second language may well answer in the first.
 */
export function matchKeywords(utterance: string, choices: KeywordChoice[]): string | null {
  const tokens = tokenize(utterance);
  if (tokens.length === 0) return null;
  const hits = choices.filter((choice) =>
    LANGS.some((lang: Lang) => (choice.keywords?.[lang] ?? []).some((keyword) => containsPhrase(tokens, keyword))),
  );
  return hits.length === 1 ? hits[0].key : null;
}

function best(candidates: Candidate[]): Candidate | undefined {
  return candidates.reduce<Candidate | undefined>(
    (top, candidate) => (!top || candidate.similarity > top.similarity ? candidate : top),
    undefined,
  );
}

export function decideIntent(input: {
  utterance: string;
  choices: KeywordChoice[];
  candidates: Candidate[];
  thresholds?: Thresholds;
}): IntentDecision {
  const thresholds = input.thresholds ?? DEFAULT_THRESHOLDS;
  if (tokenize(input.utterance).length === 0) return { kind: "no-match", reason: "empty" };

  const choiceKeys = new Set(input.choices.map((choice) => choice.key));
  // Ignore anything that is neither a choice of this scene nor a known global intent.
  const candidates = input.candidates.filter((candidate) =>
    candidate.scope === "scene" ? choiceKeys.has(candidate.intentKey) : isGlobalIntentKey(candidate.intentKey),
  );

  // 1. Stop and grown-up come first when they are clear.
  const priority = best(
    candidates.filter((c) => c.scope === "global" && PRIORITY_INTENTS.includes(c.intentKey)),
  );
  if (priority && priority.similarity >= thresholds.priority) {
    return { kind: "global", intent: priority.intentKey as GlobalIntentKey, method: "semantic", similarity: priority.similarity };
  }

  // 2. An unambiguous keyword settles it ("left", "the red one").
  const keywordChoice = matchKeywords(input.utterance, input.choices);
  if (keywordChoice) {
    const similarity = candidates.find((c) => c.scope === "scene" && c.intentKey === keywordChoice)?.similarity ?? null;
    return { kind: "choice", choiceKey: keywordChoice, method: "keyword", similarity };
  }

  // 3. Otherwise the nearest intent must be close enough and clearly ahead.
  const top = best(candidates);
  //    The nearest one has to pass its own bar: a global intent may not slip in
  //    below a choice that was closer but not close enough.
  if (!top || top.similarity < (top.scope === "scene" ? thresholds.choice : thresholds.global)) {
    return { kind: "no-match", reason: "low-confidence" };
  }
  const runnerUp = best(candidates.filter((c) => c !== top));
  if (runnerUp && top.similarity - runnerUp.similarity < thresholds.margin) {
    return { kind: "no-match", reason: "ambiguous" };
  }
  return top.scope === "scene"
    ? { kind: "choice", choiceKey: top.intentKey, method: "semantic", similarity: top.similarity }
    : { kind: "global", intent: top.intentKey as GlobalIntentKey, method: "semantic", similarity: top.similarity };
}
