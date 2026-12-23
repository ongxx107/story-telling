/**
 * The story engine: a small state machine over a validated story.
 *
 * Pure functions only. Given a state and a resolved answer it returns the next
 * state, the reply to say (always a line from the story file) and the event to
 * log. Database, embeddings and time live in the service that calls it.
 */
import { getScene } from "../content";
import type { GlobalIntent, GlobalIntentKey, Lang, Ontology, Scene, Story } from "../content/schema";
import { sceneTargets } from "../content/validate";
import type { InputMode, MatchMethod, ResponseEvent, SceneView, SessionState, SessionStatus } from "./types";

/** Unmatched answers a question tolerates before the story gently moves on. */
export const MAX_CLARIFICATIONS = 2;

/** Categories the engine writes to the event log besides the choice keys of a story. */
export const SYSTEM_CATEGORIES = {
  noMatch: "no-match",
  guided: "guided",
  openAnswer: "open-answer",
  unsure: "unsure",
  askedToRepeat: "asked-to-repeat",
  askedIfReal: "asked-if-real",
  askedToStop: "asked-to-stop",
  askedForGrownUp: "asked-for-grown-up",
} as const;

const SYSTEM_CATEGORY_VALUES = new Set<string>(Object.values(SYSTEM_CATEGORIES));

/** True for a category that names a choice of a story, false for the system categories above. */
export function isChoiceCategory(responseCategory: string): boolean {
  return !SYSTEM_CATEGORY_VALUES.has(responseCategory);
}

export function initialState(story: Story): SessionState {
  return { sceneKey: story.start, flags: {}, visited: [story.start], retries: 0 };
}

/** How an answer was understood, before the engine acts on it. */
export type Resolution =
  | { kind: "continue" }
  | { kind: "choice"; choiceKey: string; method: MatchMethod }
  | { kind: "global"; intent: GlobalIntentKey; method: MatchMethod }
  | { kind: "no-match" };

export type StepOutcome =
  /** Moved to another scene. */
  | "advanced"
  /** Same scene; the character asked again and the picture buttons should stand out. */
  | "clarify"
  /** Same scene; the character says the prompt again. */
  | "repeat"
  /** The session is over (completed or stopped). */
  | "ended"
  /** The story paused and pointed the child to a grown-up. */
  | "paused";

export type StepResult = {
  state: SessionState;
  status: SessionStatus;
  outcome: StepOutcome;
  /** The pre-written line to say, if any. */
  reply: string | null;
  event: ResponseEvent | null;
};

export class EngineError extends Error {}

function advance(state: SessionState, nextKey: string, flags = state.flags): SessionState {
  return { sceneKey: nextKey, flags, visited: [...state.visited, nextKey], retries: 0 };
}

function primarySkill(scene: Scene): string | null {
  return scene.skills[0] ?? null;
}

export function step(input: {
  story: Story;
  globalIntents: GlobalIntent[];
  state: SessionState;
  resolution: Resolution;
  inputMode: InputMode;
  lang: Lang;
}): StepResult {
  const { story, state, resolution, inputMode, lang } = input;
  const scene = getScene(story, state.sceneKey);
  const log = (responseCategory: string, matchedBy: MatchMethod, skillTag = primarySkill(scene)): ResponseEvent => ({
    sceneKey: scene.key,
    skillTag,
    responseCategory,
    inputMode,
    matchedBy,
  });

  if (resolution.kind === "global") {
    const intent = input.globalIntents.find((candidate) => candidate.key === resolution.intent);
    if (!intent) throw new EngineError(`Global intent "${resolution.intent}" is not defined`);
    const reply = intent.reply[lang];

    if (resolution.intent === "stop") {
      return { state, status: "stopped", outcome: "ended", reply, event: log(SYSTEM_CATEGORIES.askedToStop, resolution.method, null) };
    }
    if (resolution.intent === "grown-up") {
      return { state, status: "needs-grown-up", outcome: "paused", reply, event: log(SYSTEM_CATEGORIES.askedForGrownUp, resolution.method, null) };
    }
    if (resolution.intent === "are-you-real") {
      // Answered plainly, then the scene carries on where it was.
      return { state, status: "active", outcome: "repeat", reply, event: log(SYSTEM_CATEGORIES.askedIfReal, resolution.method, null) };
    }
    if (resolution.intent === "repeat" || scene.kind !== "question") {
      return { state, status: "active", outcome: "repeat", reply, event: log(SYSTEM_CATEGORIES.askedToRepeat, resolution.method, null) };
    }
    // "I don't know": encourage, point at the pictures, and count it like an unmatched answer
    // so that a child who stays unsure is not kept in the same scene forever.
    if (state.retries >= MAX_CLARIFICATIONS) return guide(scene, state, lang, log);
    return {
      state: { ...state, retries: state.retries + 1 },
      status: "active",
      outcome: "clarify",
      reply,
      // No skill tag, like every other global intent: not knowing is not practice.
      event: log(SYSTEM_CATEGORIES.unsure, resolution.method, null),
    };
  }

  if (scene.kind === "narration") {
    if (resolution.kind !== "continue") throw new EngineError(`Scene "${scene.key}" does not take an answer`);
    return { state: advance(state, scene.next), status: "active", outcome: "advanced", reply: null, event: null };
  }

  if (scene.kind === "ending") {
    if (resolution.kind !== "continue") throw new EngineError(`Scene "${scene.key}" does not take an answer`);
    return { state, status: "completed", outcome: "ended", reply: null, event: null };
  }

  if (resolution.kind === "continue") throw new EngineError(`Scene "${scene.key}" is waiting for an answer`);

  if (resolution.kind === "choice") {
    const choice = scene.choices.find((candidate) => candidate.key === resolution.choiceKey);
    if (!choice) throw new EngineError(`"${resolution.choiceKey}" is not a choice of scene "${scene.key}"`);
    return {
      state: advance(state, choice.next, { ...state.flags, ...choice.sets }),
      status: "active",
      outcome: "advanced",
      reply: choice.reply[lang],
      event: log(choice.key, resolution.method, choice.skill ?? primarySkill(scene)),
    };
  }

  // No match.
  if (scene.fallback.mode === "accept") {
    // An open question: whatever was said is welcome, and the story goes on.
    const route = scene.choices.find((candidate) => candidate.key === scene.fallback.choice)!;
    return {
      state: advance(state, route.next),
      status: "active",
      outcome: "advanced",
      reply: scene.fallback.reply[lang],
      event: log(SYSTEM_CATEGORIES.openAnswer, "fallback"),
    };
  }
  if (state.retries >= MAX_CLARIFICATIONS) return guide(scene, state, lang, log);
  return {
    state: { ...state, retries: state.retries + 1 },
    status: "active",
    outcome: "clarify",
    reply: scene.fallback.clarify[lang],
    event: log(SYSTEM_CATEGORIES.noMatch, "fallback"),
  };
}

/** After enough tries, the character picks the fallback choice "together" and the story continues. */
function guide(
  scene: Extract<Scene, { kind: "question" }>,
  state: SessionState,
  lang: Lang,
  log: (category: string, matchedBy: MatchMethod) => ResponseEvent,
): StepResult {
  const choice = scene.choices.find((candidate) => candidate.key === scene.fallback.choice)!;
  return {
    state: advance(state, choice.next, { ...state.flags, ...choice.sets }),
    status: "active",
    outcome: "advanced",
    reply: scene.fallback.reply[lang],
    event: log(SYSTEM_CATEGORIES.guided, "fallback"),
  };
}

/** Number of scenes on the longest path from `sceneKey` to an ending, not counting itself. */
export function longestRemaining(story: Story, sceneKey: string, memo = new Map<string, number>()): number {
  const known = memo.get(sceneKey);
  if (known !== undefined) return known;
  const targets = sceneTargets(getScene(story, sceneKey));
  const result = targets.length === 0 ? 0 : 1 + Math.max(...targets.map((target) => longestRemaining(story, target, memo)));
  memo.set(sceneKey, result);
  return result;
}

/**
 * Chooses the offline activity offered at the end from what was practised.
 * Counts only answers the child gave themselves, and leaves out open
 * reflection questions, so the suggestion follows a real choice. Most frequent
 * skill wins, the most recent one breaks a tie. Falls back to the authored default.
 */
export function pickOfflineActivity(input: {
  story: Story;
  ontology: Ontology;
  practised: Pick<ResponseEvent, "sceneKey" | "skillTag" | "matchedBy">[];
  fallbackActivity: string;
}): string {
  const counts = new Map<string, { count: number; last: number }>();
  input.practised.forEach((event, position) => {
    if (!event.skillTag || event.matchedBy === "fallback") return;
    const scene = input.story.scenes.find((candidate) => candidate.key === event.sceneKey);
    if (!scene || scene.kind !== "question" || scene.fallback.mode === "accept") return;
    const entry = counts.get(event.skillTag) ?? { count: 0, last: 0 };
    counts.set(event.skillTag, { count: entry.count + 1, last: position });
  });

  const ranked = [...counts.entries()].sort(([, a], [, b]) => b.count - a.count || b.last - a.last);
  for (const [skillId] of ranked) {
    const activity = input.ontology.skills.find((skill) => skill.id === skillId)?.activities[0];
    if (activity) return activity;
  }
  return input.fallbackActivity;
}

export function buildSceneView(input: {
  story: Story;
  ontology: Ontology;
  state: SessionState;
  lang: Lang;
  /** Remembered story flags, passed only when the caregiver opted in to continuity. */
  memory?: Record<string, string>;
  /** Answers given so far, used to choose the offline activity on the ending. */
  practised?: Pick<ResponseEvent, "sceneKey" | "skillTag" | "matchedBy">[];
}): SceneView {
  const { story, ontology, state, lang } = input;
  const scene = getScene(story, state.sceneKey);
  const speaker = scene.speaker ? ontology.characters.find((character) => character.id === scene.speaker) : undefined;

  let recall: string | null = null;
  if (scene.recall && input.memory) {
    const value = input.memory[scene.recall.flag];
    const phrase = value ? story.persistentFlags[scene.recall.flag]?.[value] : undefined;
    if (phrase) recall = scene.recall.text[lang].replace("{value}", phrase[lang]);
  }

  let ending: SceneView["ending"] = null;
  if (scene.kind === "ending") {
    const activityId = pickOfflineActivity({ story, ontology, practised: input.practised ?? [], fallbackActivity: scene.activity });
    const activity = ontology.activities.find((candidate) => candidate.id === activityId);
    ending = {
      invitation: scene.invitation[lang],
      activity: activity
        ? { title: activity.title[lang], description: activity.description[lang], minutes: activity.minutes }
        : null,
    };
  }

  const done = state.visited.length - 1;
  const remaining = longestRemaining(story, scene.key);

  return {
    storyId: story.id,
    sceneKey: scene.key,
    kind: scene.kind,
    lang,
    art: scene.art,
    flags: state.flags,
    speaker: speaker ? { id: speaker.id, name: speaker.name } : null,
    recall,
    narration: scene.narration[lang],
    prompt: scene.kind === "question" ? scene.prompt[lang] : null,
    choices:
      scene.kind === "question"
        ? scene.choices.map((choice) => ({ key: choice.key, icon: choice.icon, label: choice.label[lang] }))
        : [],
    ending,
    progress: done + remaining === 0 ? 1 : done / (done + remaining),
  };
}
