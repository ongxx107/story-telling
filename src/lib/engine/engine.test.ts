import { describe, expect, it } from "vitest";
import { tinyContent } from "../../../tests/fixtures/content";
import { getContent, loadContent } from "../content";
import type { Lang, Story } from "../content/schema";
import { sceneTargets } from "../content/validate";
import {
  buildSceneView,
  EngineError,
  initialState,
  longestRemaining,
  MAX_CLARIFICATIONS,
  pickOfflineActivity,
  step,
  type Resolution,
} from "./engine";
import type { ResponseEvent, SessionState } from "./types";

const tiny = loadContent(tinyContent());
const story = tiny.stories[0];
const base = { story, globalIntents: tiny.globalIntents, inputMode: "tap" as const, lang: "en" as Lang };
const run = (state: SessionState, resolution: Resolution) => step({ ...base, state, resolution });
const tap = (choiceKey: string): Resolution => ({ kind: "choice", choiceKey, method: "tap" });

describe("step", () => {
  it("follows a choice, says its reply, sets its flags and logs the category", () => {
    const result = run(initialState(story), tap("took-pear"));
    expect(result.outcome).toBe("advanced");
    expect(result.reply).toBe("A pear!");
    expect(result.state).toEqual({ sceneKey: "pear-path", flags: { fruit: "pear" }, visited: ["pick", "pear-path"], retries: 0 });
    expect(result.event).toEqual({
      sceneKey: "pick",
      skillTag: "sharing",
      responseCategory: "took-pear",
      inputMode: "tap",
      matchedBy: "tap",
    });
  });

  it("uses the scene's first skill when the choice does not name one", () => {
    expect(run(initialState(story), tap("took-apple")).event?.skillTag).toBe("choosing");
  });

  it("asks again on an unmatched answer and stays in the scene", () => {
    const result = run(initialState(story), { kind: "no-match" });
    expect(result.outcome).toBe("clarify");
    expect(result.reply).toBe("Tap a fruit.");
    expect(result.state.sceneKey).toBe("pick");
    expect(result.state.retries).toBe(1);
    expect(result.event?.responseCategory).toBe("no-match");
  });

  it("moves on along the fallback choice after enough tries, and logs it as guided", () => {
    let state = initialState(story);
    for (let attempt = 0; attempt < MAX_CLARIFICATIONS; attempt++) {
      state = run(state, { kind: "no-match" }).state;
    }
    const result = run(state, { kind: "no-match" });
    expect(result.outcome).toBe("advanced");
    expect(result.reply).toBe("Let's take the apple.");
    expect(result.state.sceneKey).toBe("apple-path");
    expect(result.state.flags).toEqual({ fruit: "apple" });
    // Not recorded as the child's own choice.
    expect(result.event).toMatchObject({ responseCategory: "guided", matchedBy: "fallback" });
  });

  it("walks a narration scene with continue and logs nothing", () => {
    const afterChoice = run(initialState(story), tap("took-apple")).state;
    const result = run(afterChoice, { kind: "continue" });
    expect(result.state.sceneKey).toBe("end");
    expect(result.event).toBeNull();
  });

  it("completes the session from the ending", () => {
    const state: SessionState = { sceneKey: "end", flags: {}, visited: ["pick", "apple-path", "end"], retries: 0 };
    const result = run(state, { kind: "continue" });
    expect(result.status).toBe("completed");
    expect(result.outcome).toBe("ended");
  });

  it("stops when asked to, from any scene, without changing the state", () => {
    const state = initialState(story);
    const result = run(state, { kind: "global", intent: "stop", method: "semantic" });
    expect(result.status).toBe("stopped");
    expect(result.reply).toBe("Okay, we stop.");
    expect(result.state).toBe(state);
    expect(result.event).toMatchObject({ responseCategory: "asked-to-stop", skillTag: null });
  });

  it("rejects answers that make no sense for the scene", () => {
    expect(() => run(initialState(story), { kind: "continue" })).toThrow(EngineError);
    expect(() => run(initialState(story), tap("took-plum"))).toThrow(EngineError);
    const narration: SessionState = { sceneKey: "apple-path", flags: {}, visited: ["pick", "apple-path"], retries: 0 };
    expect(() => run(narration, tap("took-apple"))).toThrow(EngineError);
  });
});

describe("step with the shipped story", () => {
  const content = getContent();
  const moonKite = content.stories[0];
  const play = (state: SessionState, resolution: Resolution, lang: Lang = "en") =>
    step({ story: moonKite, globalIntents: content.globalIntents, state, resolution, inputMode: "voice", lang });

  it("welcomes any answer to an open question", () => {
    const state: SessionState = { sceneKey: "moon-rise", flags: {}, visited: ["moon-rise"], retries: 0 };
    const result = play(state, { kind: "no-match" });
    expect(result.outcome).toBe("advanced");
    expect(result.state.sceneKey).toBe("goodnight");
    expect(result.event).toMatchObject({ responseCategory: "open-answer", matchedBy: "fallback" });
  });

  it("pauses and points to a grown-up, in the session language", () => {
    const result = play(initialState(moonKite), { kind: "global", intent: "grown-up", method: "semantic" }, "de");
    expect(result.status).toBe("needs-grown-up");
    expect(result.outcome).toBe("paused");
    expect(result.reply).toContain("Erwachsenen");
  });

  it("says plainly that the characters are made up, and stays in the scene", () => {
    const state = initialState(moonKite);
    const result = play(state, { kind: "global", intent: "are-you-real", method: "semantic" });
    expect(result.status).toBe("active");
    expect(result.outcome).toBe("repeat");
    expect(result.state).toBe(state);
    expect(result.reply).toContain("made-up");
    expect(result.event).toMatchObject({ responseCategory: "asked-if-real", skillTag: null });
  });

  it("treats 'I don't know' as a try, so an unsure child still reaches the next scene", () => {
    let state = initialState(moonKite);
    const unsure: Resolution = { kind: "global", intent: "unsure", method: "semantic" };
    for (let attempt = 0; attempt < MAX_CLARIFICATIONS; attempt++) {
      const result = play(state, unsure);
      expect(result.outcome).toBe("clarify");
      expect(result.event).toMatchObject({ responseCategory: "unsure", skillTag: null });
      state = result.state;
    }
    expect(play(state, unsure).state.sceneKey).toBe("gust");
  });

  it("reaches an ending on every path, whatever is chosen", () => {
    const walk = (current: Story, state: SessionState, depth = 0): number => {
      expect(depth).toBeLessThan(50);
      const scene = current.scenes.find((candidate) => candidate.key === state.sceneKey)!;
      if (scene.kind === "ending") return 1;
      if (scene.kind === "narration") return walk(current, play(state, { kind: "continue" }).state, depth + 1);
      return scene.choices
        .map((choice) => walk(current, play(state, { kind: "choice", choiceKey: choice.key, method: "tap" }).state, depth + 1))
        .reduce((sum, paths) => sum + paths, 0);
    };
    // 3 ribbons x 2 paths x 2 answers on the way x 2 ways to settle the disagreement x 3 favourite parts
    expect(walk(moonKite, initialState(moonKite))).toBe(72);
  });
});

describe("buildSceneView", () => {
  const view = (state: SessionState, extra: Partial<Parameters<typeof buildSceneView>[0]> = {}) =>
    buildSceneView({ story, ontology: tiny.ontology, state, lang: "en", ...extra });

  it("exposes the labels of the choices but not their replies or routes", () => {
    const scene = view(initialState(story));
    expect(scene.choices).toEqual([
      { key: "took-apple", icon: "🍎", label: "Apple" },
      { key: "took-pear", icon: "🍐", label: "Pear" },
    ]);
    expect(JSON.stringify(scene)).not.toContain("A pear!");
    expect(scene.speaker).toEqual({ id: "bo", name: "Bo" });
  });

  it("recalls a remembered choice only when a memory is passed in", () => {
    expect(view(initialState(story)).recall).toBeNull();
    expect(view(initialState(story), { memory: { fruit: "pear" } }).recall).toBe("Last time you picked the pear.");
    expect(view(initialState(story), { memory: { fruit: "durian" } }).recall).toBeNull();
  });

  it("reports progress from 0 at the start to 1 at the ending", () => {
    expect(view(initialState(story)).progress).toBe(0);
    expect(view({ sceneKey: "apple-path", flags: {}, visited: ["pick", "apple-path"], retries: 0 }).progress).toBe(0.5);
    expect(view({ sceneKey: "end", flags: {}, visited: ["pick", "apple-path", "end"], retries: 0 }).progress).toBe(1);
  });

  it("offers the authored activity on the ending when nothing was practised", () => {
    const ending = view({ sceneKey: "end", flags: {}, visited: ["end"], retries: 0 }).ending;
    expect(ending?.activity?.title).toBe("A walk");
  });
});

describe("longestRemaining", () => {
  it("counts the scenes still ahead on the longest path", () => {
    expect(longestRemaining(story, "pick")).toBe(2);
    expect(longestRemaining(story, "end")).toBe(0);
  });

  it("agrees with the scene graph of the shipped story", () => {
    const moonKite = getContent().stories[0];
    for (const scene of moonKite.scenes) {
      const targets = sceneTargets(scene);
      const expected = targets.length === 0 ? 0 : 1 + Math.max(...targets.map((target) => longestRemaining(moonKite, target)));
      expect(longestRemaining(moonKite, scene.key)).toBe(expected);
    }
  });
});

describe("pickOfflineActivity", () => {
  const content = getContent();
  const moonKite = content.stories[0];
  const pick = (practised: Pick<ResponseEvent, "sceneKey" | "skillTag" | "matchedBy">[]) =>
    pickOfflineActivity({ story: moonKite, ontology: content.ontology, practised, fallbackActivity: "two-path-walk" });

  it("follows the skill practised most often", () => {
    expect(
      pick([
        { sceneKey: "hello-tavi", skillTag: "turn-taking", matchedBy: "tap" },
        { sceneKey: "forest-crossroads", skillTag: "explaining-choices", matchedBy: "semantic" },
        { sceneKey: "disagreement", skillTag: "turn-taking", matchedBy: "keyword" },
      ]),
    ).toBe("talking-spoon");
  });

  it("breaks a tie with the most recent skill and skips open reflection questions", () => {
    expect(
      pick([
        { sceneKey: "forest-crossroads", skillTag: "explaining-choices", matchedBy: "tap" },
        { sceneKey: "disagreement", skillTag: "resolving-disagreements", matchedBy: "tap" },
        { sceneKey: "moon-rise", skillTag: "sharing-thoughts", matchedBy: "tap" },
      ]),
    ).toBe("both-ideas-plan");
  });

  it("ignores answers the story had to guide, and falls back to the authored default", () => {
    expect(pick([{ sceneKey: "disagreement", skillTag: "resolving-disagreements", matchedBy: "fallback" }])).toBe("two-path-walk");
  });
});
