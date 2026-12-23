import type { Art, Lang } from "../content/schema";

export const SESSION_STATUSES = [
  "active",
  "completed",
  "time-limit",
  "stopped",
  "needs-grown-up",
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Short-lived state of one play session. Holds story choices only, never what was said. */
export type SessionState = {
  sceneKey: string;
  /** Flags set by choices in this session, e.g. `{ ribbon: "red" }`. */
  flags: Record<string, string>;
  /** Scene keys in the order they were shown. */
  visited: string[];
  /** Unmatched answers in the current scene. Reset when the scene changes. */
  retries: number;
};

export const INPUT_MODES = ["tap", "text", "voice"] as const;
export type InputMode = (typeof INPUT_MODES)[number];

/** How a response was resolved to a category. */
export const MATCH_METHODS = ["tap", "keyword", "semantic", "fallback"] as const;
export type MatchMethod = (typeof MATCH_METHODS)[number];

/**
 * One row of the minimal event log. Deliberately has no field for the words a
 * child used: only the category the answer was mapped to.
 */
export type ResponseEvent = {
  sceneKey: string;
  skillTag: string | null;
  responseCategory: string;
  inputMode: InputMode;
  matchedBy: MatchMethod;
};

export type ChoiceView = {
  key: string;
  icon: string;
  label: string;
};

/** Everything the player needs to render one scene, already localized. */
export type SceneView = {
  storyId: string;
  sceneKey: string;
  kind: "narration" | "question" | "ending";
  lang: Lang;
  art: Art;
  flags: Record<string, string>;
  speaker: { id: string; name: string } | null;
  /** Shown before the narration when an opted-in memory exists. */
  recall: string | null;
  narration: string;
  prompt: string | null;
  choices: ChoiceView[];
  ending: {
    invitation: string;
    activity: { title: string; description: string; minutes: number } | null;
  } | null;
  /** 0..1, how far along the longest remaining path this scene is. */
  progress: number;
};
