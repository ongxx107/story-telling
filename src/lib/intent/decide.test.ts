import { describe, expect, it } from "vitest";
import { decideIntent, matchKeywords, type Candidate, type KeywordChoice } from "./decide";

const choices: KeywordChoice[] = [
  { key: "chose-left-path", keywords: { en: ["left", "river"], de: ["links", "fluss"] } },
  { key: "chose-right-path", keywords: { en: ["right", "hill"], de: ["rechts", "hügel"] } },
];

const scene = (intentKey: string, similarity: number): Candidate => ({ intentKey, scope: "scene", similarity });
const global = (intentKey: string, similarity: number): Candidate => ({ intentKey, scope: "global", similarity });

describe("matchKeywords", () => {
  it("finds a keyword as a whole word, ignoring case and punctuation", () => {
    expect(matchKeywords("Left!", choices)).toBe("chose-left-path");
    expect(matchKeywords("to the RIVER, please", choices)).toBe("chose-left-path");
  });

  it("does not match inside another word", () => {
    expect(matchKeywords("a leftover sandwich", choices)).toBeNull();
    expect(matchKeywords("brightly", choices)).toBeNull();
  });

  it("accepts keywords of the other language", () => {
    expect(matchKeywords("links", choices)).toBe("chose-left-path");
    expect(matchKeywords("auf den Hügel", choices)).toBe("chose-right-path");
  });

  it("gives up when keywords of two choices occur", () => {
    expect(matchKeywords("left or right", choices)).toBeNull();
  });
});

describe("decideIntent", () => {
  it("treats an empty answer as no match", () => {
    expect(decideIntent({ utterance: "  ...  ", choices, candidates: [] })).toEqual({ kind: "no-match", reason: "empty" });
  });

  it("uses a keyword even when the similarity is low", () => {
    const decision = decideIntent({ utterance: "left", choices, candidates: [scene("chose-left-path", 0.31)] });
    expect(decision).toEqual({ kind: "choice", choiceKey: "chose-left-path", method: "keyword", similarity: 0.31 });
  });

  it("accepts the nearest choice when it is close enough and clearly ahead", () => {
    const decision = decideIntent({
      utterance: "down where the water is",
      choices,
      candidates: [scene("chose-left-path", 0.72), scene("chose-right-path", 0.3), global("unsure", 0.2)],
    });
    expect(decision).toEqual({ kind: "choice", choiceKey: "chose-left-path", method: "semantic", similarity: 0.72 });
  });

  it("fails closed on off-topic answers", () => {
    const decision = decideIntent({
      utterance: "I like pizza",
      choices,
      candidates: [scene("chose-left-path", 0.12), scene("chose-right-path", 0.2), global("stop", 0.18)],
    });
    expect(decision).toEqual({ kind: "no-match", reason: "low-confidence" });
  });

  it("fails closed when two intents are almost equally close", () => {
    const decision = decideIntent({
      utterance: "that way",
      choices,
      candidates: [scene("chose-left-path", 0.76), scene("chose-right-path", 0.73)],
    });
    expect(decision).toEqual({ kind: "no-match", reason: "ambiguous" });
  });

  it("recognises a global intent such as asking to hear it again", () => {
    const decision = decideIntent({
      utterance: "what did you say",
      choices,
      candidates: [scene("chose-left-path", 0.2), global("repeat", 0.88)],
    });
    expect(decision).toEqual({ kind: "global", intent: "repeat", method: "semantic", similarity: 0.88 });
  });

  it("lets a clear request for a grown-up win over a keyword", () => {
    const decision = decideIntent({
      utterance: "I want my mom, not the river",
      choices,
      candidates: [scene("chose-left-path", 0.5), global("grown-up", 0.81)],
    });
    expect(decision).toEqual({ kind: "global", intent: "grown-up", method: "semantic", similarity: 0.81 });
  });

  it("does not let a vague resemblance to 'stop' override a keyword", () => {
    const decision = decideIntent({
      utterance: "stop at the river",
      choices,
      candidates: [scene("chose-left-path", 0.55), global("stop", 0.6)],
    });
    expect(decision.kind).toBe("choice");
  });

  it("holds scene choices to a stricter bar than global intents", () => {
    const asChoice = decideIntent({ utterance: "over there maybe", choices, candidates: [scene("chose-left-path", 0.65)] });
    expect(asChoice).toEqual({ kind: "no-match", reason: "low-confidence" });

    const asGlobal = decideIntent({ utterance: "can we finish", choices, candidates: [global("stop", 0.65)] });
    expect(asGlobal).toEqual({ kind: "global", intent: "stop", method: "semantic", similarity: 0.65 });
  });

  it("does not accept a global intent that sits below a closer choice", () => {
    const decision = decideIntent({
      utterance: "over there maybe",
      choices,
      candidates: [scene("chose-left-path", 0.69), global("unsure", 0.61)],
    });
    expect(decision).toEqual({ kind: "no-match", reason: "low-confidence" });
  });

  it("ignores candidates that are not choices of the current scene", () => {
    const decision = decideIntent({
      utterance: "something else",
      choices,
      candidates: [scene("choice-from-another-scene", 0.95), global("not-an-intent", 0.99)],
    });
    expect(decision).toEqual({ kind: "no-match", reason: "low-confidence" });
  });
});
