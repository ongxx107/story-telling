/**
 * The authoring format for stories and the ontology around them.
 *
 * Everything a child can see or hear is written and reviewed by a person and
 * lives in `content/`. Nothing in this model is generated at runtime: a
 * question scene lists the only replies the character is allowed to give.
 */
import { z } from "zod";

export const LANGS = ["en", "de"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

export const AGE_BANDS = ["3-4", "5-6", "7-8"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "must be a kebab-case slug");

export const localizedSchema = z.object({
  en: z.string().min(1),
  de: z.string().min(1),
});
export type Localized = z.infer<typeof localizedSchema>;

const utterance = z.string().min(1).max(120);
export const localizedListSchema = z.object({
  en: z.array(utterance),
  de: z.array(utterance),
});
export type LocalizedList = z.infer<typeof localizedListSchema>;

const examplesSchema = z.object({
  en: z.array(utterance).min(4),
  de: z.array(utterance).min(4),
});

// --- Illustrations -----------------------------------------------------------

export const BACKDROPS = ["meadow", "crossroads", "river", "hill", "oak", "night"] as const;
export type Backdrop = (typeof BACKDROPS)[number];

export const KITE_STATES = ["none", "held", "flying", "stuck", "free"] as const;
export type KiteState = (typeof KITE_STATES)[number];

export const artSchema = z.object({
  backdrop: z.enum(BACKDROPS),
  characters: z.array(slug).default([]),
  kite: z.enum(KITE_STATES).default("none"),
});
export type Art = z.infer<typeof artSchema>;

// --- Scenes ------------------------------------------------------------------

export const choiceSchema = z.object({
  /** Stable category written to the event log, e.g. `chose-left-path`. */
  key: slug,
  /** A single emoji for the picture button, so a choice never depends on reading. */
  icon: z.string().min(1).max(8),
  label: localizedSchema,
  /** Reviewed example utterances. Free speech is only ever matched against these. */
  examples: examplesSchema,
  /** Optional words that settle the match on their own ("left", "links"). */
  keywords: localizedListSchema.optional(),
  /** The one reply the character gives for this choice. */
  reply: localizedSchema,
  next: slug,
  /** Skill this particular choice practises, when it differs from the scene's first skill. */
  skill: slug.optional(),
  /** Story flags this choice sets, e.g. `{ ribbon: "red" }`. */
  sets: z.record(slug, slug).optional(),
});
export type Choice = z.infer<typeof choiceSchema>;

const sceneCommon = {
  key: slug,
  /** Short human-readable name, shown to caregivers and in search results. */
  title: localizedSchema,
  art: artSchema,
  /** Character who is speaking. The narrator speaks when omitted. */
  speaker: slug.optional(),
  narration: localizedSchema,
  /** A line shown first when an opted-in story memory exists. `{value}` is replaced. */
  recall: z.object({ flag: slug, text: localizedSchema }).optional(),
  skills: z.array(slug).default([]),
  vocabulary: z.array(slug).default([]),
  themes: z.array(slug).default([]),
};

export const narrationSceneSchema = z.object({
  ...sceneCommon,
  kind: z.literal("narration"),
  next: slug,
});

export const questionSceneSchema = z.object({
  ...sceneCommon,
  kind: z.literal("question"),
  prompt: localizedSchema,
  choices: z.array(choiceSchema).min(2).max(4),
  /**
   * What happens when a spoken or typed answer matches no choice.
   * - `clarify`: the character asks again and the picture buttons are highlighted;
   *   after a couple of tries the story gently continues along `choice`.
   * - `accept`: for open questions, any answer is welcomed and the story continues.
   */
  fallback: z.object({
    mode: z.enum(["clarify", "accept"]),
    clarify: localizedSchema,
    reply: localizedSchema,
    choice: slug,
  }),
});

export const endingSceneSchema = z.object({
  ...sceneCommon,
  kind: z.literal("ending"),
  /** Invitation to carry the skill into real life, away from the screen. */
  invitation: localizedSchema,
  activity: slug,
});

export const sceneSchema = z.discriminatedUnion("kind", [
  narrationSceneSchema,
  questionSceneSchema,
  endingSceneSchema,
]);
export type Scene = z.infer<typeof sceneSchema>;
export type NarrationScene = z.infer<typeof narrationSceneSchema>;
export type QuestionScene = z.infer<typeof questionSceneSchema>;
export type EndingScene = z.infer<typeof endingSceneSchema>;

export const storySchema = z.object({
  id: slug,
  version: z.number().int().positive(),
  title: localizedSchema,
  summary: localizedSchema,
  ageBands: z.array(z.enum(AGE_BANDS)).min(1),
  estMinutes: z.number().int().positive(),
  start: slug,
  cover: artSchema,
  /**
   * Flags that may be remembered between sessions when a caregiver opts in.
   * Maps flag -> allowed value -> the phrase used when recalling it.
   * Only fictional story choices belong here, never facts about the child.
   */
  persistentFlags: z.record(slug, z.record(slug, localizedSchema)).default({}),
  scenes: z.array(sceneSchema).min(1),
});
export type Story = z.infer<typeof storySchema>;

// --- Ontology ----------------------------------------------------------------

export const characterSchema = z.object({
  id: slug,
  name: z.string().min(1),
  species: localizedSchema,
  description: localizedSchema,
});
export type Character = z.infer<typeof characterSchema>;

export const skillSchema = z.object({
  id: slug,
  label: localizedSchema,
  description: localizedSchema,
  /** Skills this one builds on (prerequisites). */
  buildsOn: z.array(slug).default([]),
  /** Offline activities that reinforce the skill. */
  activities: z.array(slug).default([]),
});
export type Skill = z.infer<typeof skillSchema>;

export const wordSchema = z.object({
  id: slug,
  term: localizedSchema,
  definition: localizedSchema,
});
export type Word = z.infer<typeof wordSchema>;

export const themeSchema = z.object({
  id: slug,
  label: localizedSchema,
  description: localizedSchema,
});
export type Theme = z.infer<typeof themeSchema>;

export const activitySchema = z.object({
  id: slug,
  title: localizedSchema,
  description: localizedSchema,
  minutes: z.number().int().positive(),
});
export type Activity = z.infer<typeof activitySchema>;

export const ontologySchema = z.object({
  characters: z.array(characterSchema),
  skills: z.array(skillSchema),
  words: z.array(wordSchema),
  themes: z.array(themeSchema),
  activities: z.array(activitySchema),
});
export type Ontology = z.infer<typeof ontologySchema>;

// --- Global intents ----------------------------------------------------------

export const GLOBAL_INTENT_KEYS = ["stop", "repeat", "unsure", "grown-up", "are-you-real"] as const;
export type GlobalIntentKey = (typeof GLOBAL_INTENT_KEYS)[number];

/**
 * Things a child may say in any scene: stop, say it again, I don't know,
 * I want my grown-up, are you real.
 */
export const globalIntentSchema = z.object({
  key: z.enum(GLOBAL_INTENT_KEYS),
  examples: examplesSchema,
  reply: localizedSchema,
});
export type GlobalIntent = z.infer<typeof globalIntentSchema>;

export const contentSchema = z.object({
  ontology: ontologySchema,
  stories: z.array(storySchema).min(1),
  globalIntents: z.array(globalIntentSchema),
});
export type Content = z.infer<typeof contentSchema>;
/** The shape authors write, before defaults are applied. */
export type ContentInput = z.input<typeof contentSchema>;
export type StoryInput = z.input<typeof storySchema>;
export type OntologyInput = z.input<typeof ontologySchema>;
export type GlobalIntentInput = z.input<typeof globalIntentSchema>;

export function sceneId(storyId: string, sceneKey: string): string {
  return `${storyId}/${sceneKey}`;
}

export function choiceId(storyId: string, sceneKey: string, choiceKey: string): string {
  return `${sceneId(storyId, sceneKey)}#${choiceKey}`;
}
