/**
 * Checks that zod cannot express: references between pieces of content and the
 * shape of each story's scene graph. A story only ships if this returns no
 * issues, which is what lets the engine assume every `next` exists and every
 * path reaches an ending.
 */
import { normalizeText } from "../text";
import { LANGS, type Content, type Scene, type Story } from "./schema";

export type ContentIssue = { path: string; message: string };

/** Scene keys a scene can lead to. */
export function sceneTargets(scene: Scene): string[] {
  if (scene.kind === "narration") return [scene.next];
  if (scene.kind === "question") {
    return [...new Set(scene.choices.map((choice) => choice.next))];
  }
  return [];
}

function findDuplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

/** Returns one cycle as a list of scene keys, or null when the graph is acyclic. */
function findCycle(story: Story, scenesByKey: Map<string, Scene>): string[] | null {
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];

  const visit = (key: string): string[] | null => {
    if (state.get(key) === "done") return null;
    if (state.get(key) === "visiting") return [...stack.slice(stack.indexOf(key)), key];
    const scene = scenesByKey.get(key);
    if (!scene) return null;
    state.set(key, "visiting");
    stack.push(key);
    for (const target of sceneTargets(scene)) {
      const cycle = visit(target);
      if (cycle) return cycle;
    }
    stack.pop();
    state.set(key, "done");
    return null;
  };

  for (const scene of story.scenes) {
    const cycle = visit(scene.key);
    if (cycle) return cycle;
  }
  return null;
}

function reachableFrom(start: string, edges: Map<string, string[]>): Set<string> {
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length > 0) {
    const key = queue.shift()!;
    if (seen.has(key)) continue;
    seen.add(key);
    queue.push(...(edges.get(key) ?? []));
  }
  return seen;
}

function validateStory(story: Story, content: Content, issues: ContentIssue[]): void {
  const { ontology } = content;
  const base = `stories.${story.id}`;
  const report = (path: string, message: string) => issues.push({ path: `${base}.${path}`, message });

  const characters = new Set(ontology.characters.map((c) => c.id));
  const skills = new Set(ontology.skills.map((s) => s.id));
  const words = new Set(ontology.words.map((w) => w.id));
  const themes = new Set(ontology.themes.map((t) => t.id));
  const activities = new Set(ontology.activities.map((a) => a.id));

  const globalExamples = new Map<string, string>();
  for (const intent of content.globalIntents) {
    for (const lang of LANGS) {
      for (const example of intent.examples[lang]) {
        globalExamples.set(`${lang}:${normalizeText(example)}`, intent.key);
      }
    }
  }

  for (const key of findDuplicates(story.scenes.map((scene) => scene.key))) {
    report(`scenes.${key}`, "scene key is used more than once");
  }
  const scenesByKey = new Map(story.scenes.map((scene) => [scene.key, scene]));

  if (!scenesByKey.has(story.start)) report("start", `start scene "${story.start}" does not exist`);
  for (const id of story.cover.characters) {
    if (!characters.has(id)) report("cover.characters", `unknown character "${id}"`);
  }
  if (!story.scenes.some((scene) => scene.kind === "ending")) {
    report("scenes", "a story needs at least one ending scene");
  }

  for (const scene of story.scenes) {
    const at = `scenes.${scene.key}`;

    for (const id of scene.art.characters) {
      if (!characters.has(id)) report(`${at}.art.characters`, `unknown character "${id}"`);
    }
    if (scene.speaker && !characters.has(scene.speaker)) {
      report(`${at}.speaker`, `unknown character "${scene.speaker}"`);
    }
    for (const id of scene.skills) {
      if (!skills.has(id)) report(`${at}.skills`, `unknown skill "${id}"`);
    }
    for (const id of scene.vocabulary) {
      if (!words.has(id)) report(`${at}.vocabulary`, `unknown word "${id}"`);
    }
    for (const id of scene.themes) {
      if (!themes.has(id)) report(`${at}.themes`, `unknown theme "${id}"`);
    }

    if (scene.recall) {
      if (!(scene.recall.flag in story.persistentFlags)) {
        report(`${at}.recall.flag`, `"${scene.recall.flag}" is not declared in persistentFlags`);
      }
      for (const lang of LANGS) {
        if (!scene.recall.text[lang].includes("{value}")) {
          report(`${at}.recall.text.${lang}`, "recall text must contain {value}");
        }
      }
    }

    for (const target of sceneTargets(scene)) {
      if (!scenesByKey.has(target)) report(`${at}.next`, `scene "${target}" does not exist`);
    }

    if (scene.kind === "ending" && !activities.has(scene.activity)) {
      report(`${at}.activity`, `unknown activity "${scene.activity}"`);
    }

    if (scene.kind === "question") {
      if (scene.skills.length === 0) {
        report(`${at}.skills`, "a question scene must name the skill it practises");
      }
      for (const key of findDuplicates(scene.choices.map((choice) => choice.key))) {
        report(`${at}.choices.${key}`, "choice key is used more than once");
      }
      if (!scene.choices.some((choice) => choice.key === scene.fallback.choice)) {
        report(`${at}.fallback.choice`, `"${scene.fallback.choice}" is not a choice of this scene`);
      }

      for (const choice of scene.choices) {
        const choiceAt = `${at}.choices.${choice.key}`;
        if (choice.skill && !skills.has(choice.skill)) {
          report(`${choiceAt}.skill`, `unknown skill "${choice.skill}"`);
        }
        for (const [flag, value] of Object.entries(choice.sets ?? {})) {
          const allowed = story.persistentFlags[flag];
          if (allowed && !(value in allowed)) {
            report(`${choiceAt}.sets.${flag}`, `"${value}" is not an allowed value of "${flag}"`);
          }
        }
      }

      // Two choices must never share an example or a keyword: the answer would be ambiguous.
      for (const lang of LANGS) {
        const exampleOwner = new Map<string, string>();
        const keywordOwner = new Map<string, string>();
        for (const choice of scene.choices) {
          for (const example of choice.examples[lang]) {
            const normalized = normalizeText(example);
            const owner = exampleOwner.get(normalized);
            if (owner && owner !== choice.key) {
              report(`${at}.choices.${choice.key}.examples.${lang}`, `"${example}" is also an example of "${owner}"`);
            }
            exampleOwner.set(normalized, choice.key);
            const globalOwner = globalExamples.get(`${lang}:${normalized}`);
            if (globalOwner) {
              report(`${at}.choices.${choice.key}.examples.${lang}`, `"${example}" is also an example of the global intent "${globalOwner}"`);
            }
          }
          for (const keyword of choice.keywords?.[lang] ?? []) {
            const normalized = normalizeText(keyword);
            const owner = keywordOwner.get(normalized);
            if (owner && owner !== choice.key) {
              report(`${at}.choices.${choice.key}.keywords.${lang}`, `"${keyword}" is also a keyword of "${owner}"`);
            }
            keywordOwner.set(normalized, choice.key);
          }
        }
      }
    }
  }

  // Shape of the scene graph: acyclic, everything reachable, every path ends.
  const cycle = findCycle(story, scenesByKey);
  if (cycle) report("scenes", `scenes form a loop: ${cycle.join(" -> ")}`);

  const forward = new Map<string, string[]>();
  const backward = new Map<string, string[]>();
  for (const scene of story.scenes) {
    const targets = sceneTargets(scene).filter((target) => scenesByKey.has(target));
    forward.set(scene.key, targets);
    for (const target of targets) {
      backward.set(target, [...(backward.get(target) ?? []), scene.key]);
    }
  }

  if (scenesByKey.has(story.start)) {
    const reachable = reachableFrom(story.start, forward);
    for (const scene of story.scenes) {
      if (!reachable.has(scene.key)) report(`scenes.${scene.key}`, "scene cannot be reached from the start");
    }
  }

  const canEnd = new Set<string>();
  for (const scene of story.scenes) {
    if (scene.kind === "ending") {
      for (const key of reachableFrom(scene.key, backward)) canEnd.add(key);
    }
  }
  for (const scene of story.scenes) {
    if (!canEnd.has(scene.key)) report(`scenes.${scene.key}`, "no ending can be reached from this scene");
  }
}

export function validateContent(content: Content): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const { ontology } = content;
  const report = (path: string, message: string) => issues.push({ path, message });

  const collections = {
    characters: ontology.characters.map((c) => c.id),
    skills: ontology.skills.map((s) => s.id),
    words: ontology.words.map((w) => w.id),
    themes: ontology.themes.map((t) => t.id),
    activities: ontology.activities.map((a) => a.id),
  };
  for (const [name, ids] of Object.entries(collections)) {
    for (const id of findDuplicates(ids)) report(`ontology.${name}.${id}`, "id is used more than once");
  }

  const skillIds = new Set(collections.skills);
  const activityIds = new Set(collections.activities);
  const linkedActivities = new Set<string>();
  for (const skill of ontology.skills) {
    for (const id of skill.buildsOn) {
      if (!skillIds.has(id)) report(`ontology.skills.${skill.id}.buildsOn`, `unknown skill "${id}"`);
      if (id === skill.id) report(`ontology.skills.${skill.id}.buildsOn`, "a skill cannot build on itself");
    }
    for (const id of skill.activities) {
      if (!activityIds.has(id)) report(`ontology.skills.${skill.id}.activities`, `unknown activity "${id}"`);
      linkedActivities.add(id);
    }
    if (skill.activities.length === 0) {
      report(`ontology.skills.${skill.id}.activities`, "every skill needs at least one offline activity");
    }
  }
  for (const id of collections.activities) {
    if (!linkedActivities.has(id)) report(`ontology.activities.${id}`, "activity is not linked from any skill");
  }

  for (const key of findDuplicates(content.globalIntents.map((intent) => intent.key))) {
    report(`globalIntents.${key}`, "intent key is used more than once");
  }
  for (const id of findDuplicates(content.stories.map((story) => story.id))) {
    report(`stories.${id}`, "story id is used more than once");
  }

  for (const story of content.stories) validateStory(story, content, issues);
  return issues;
}
