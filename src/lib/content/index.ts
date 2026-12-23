import { rawContent } from "@content";
import {
  contentSchema,
  type Content,
  type ContentInput,
  type Lang,
  type Localized,
  type Scene,
  type Story,
} from "./schema";
import { validateContent, type ContentIssue } from "./validate";

export class ContentError extends Error {
  constructor(public readonly issues: ContentIssue[]) {
    super(
      `Content is invalid:\n${issues.map((issue) => `  - ${issue.path}: ${issue.message}`).join("\n")}`,
    );
    this.name = "ContentError";
  }
}

/** Parses and cross-checks authored content. Throws a ContentError listing every problem. */
export function loadContent(raw: ContentInput): Content {
  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ContentError(
      parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );
  }
  const issues = validateContent(parsed.data);
  if (issues.length > 0) throw new ContentError(issues);
  return parsed.data;
}

let cached: Content | undefined;

/** The validated content that ships with this build. */
export function getContent(): Content {
  cached ??= loadContent(rawContent);
  return cached;
}

export function findStory(storyId: string, content: Content = getContent()): Story | undefined {
  return content.stories.find((story) => story.id === storyId);
}

export function getScene(story: Story, sceneKey: string): Scene {
  const scene = story.scenes.find((candidate) => candidate.key === sceneKey);
  if (!scene) throw new Error(`Scene "${sceneKey}" does not exist in story "${story.id}"`);
  return scene;
}

export function localize(text: Localized, lang: Lang): string {
  return text[lang];
}
