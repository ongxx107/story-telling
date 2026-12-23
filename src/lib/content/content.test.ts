import { rawContent } from "@content";
import { describe, expect, it } from "vitest";
import { tinyContent } from "../../../tests/fixtures/content";
import { ContentError, getContent, loadContent } from "./index";
import { contentSchema, LANGS, type ContentInput } from "./schema";
import { validateContent } from "./validate";

/** Applies `change` to the tiny fixture and returns the validation messages. */
function issuesAfter(change: (content: ContentInput) => void): string[] {
  const content = tinyContent();
  change(content);
  return validateContent(contentSchema.parse(content)).map((issue) => `${issue.path}: ${issue.message}`);
}

type QuestionInput = Extract<ContentInput["stories"][number]["scenes"][number], { kind: "question" }>;
const question = (content: ContentInput) => content.stories[0].scenes[0] as QuestionInput;

describe("the content shipped in content/", () => {
  it("passes every check", () => {
    expect(() => loadContent(rawContent)).not.toThrow();
  });

  it("gives every question at least two choices and example utterances in each language", () => {
    for (const story of getContent().stories) {
      for (const scene of story.scenes) {
        if (scene.kind !== "question") continue;
        expect(scene.choices.length).toBeGreaterThanOrEqual(2);
        for (const choice of scene.choices) {
          for (const lang of LANGS) {
            expect(choice.examples[lang].length, `${scene.key}/${choice.key}/${lang}`).toBeGreaterThanOrEqual(4);
          }
        }
      }
    }
  });

  it("never asks the child to come back, keep a secret or stay", () => {
    const banned = /\b(secret|don't tell|come back|miss you|only friend|geheimnis|nicht verraten|komm wieder|vermisse)\b/i;
    const texts: string[] = [];
    const collect = (value: unknown) => {
      if (typeof value === "string") texts.push(value);
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") Object.values(value).forEach(collect);
    };
    collect(getContent().stories);
    collect(getContent().globalIntents.map((intent) => intent.reply));
    expect(texts.filter((text) => banned.test(text))).toEqual([]);
  });
});

describe("validateContent", () => {
  it("accepts the tiny fixture", () => {
    expect(issuesAfter(() => {})).toEqual([]);
  });

  it("reports a choice that leads to a missing scene", () => {
    const issues = issuesAfter((c) => {
      question(c).choices[0].next = "nowhere";
    });
    expect(issues).toContain('stories.tiny.scenes.pick.next: scene "nowhere" does not exist');
  });

  it("reports a scene that cannot be reached", () => {
    const issues = issuesAfter((c) => {
      question(c).choices[1].next = "apple-path";
    });
    expect(issues).toContain("stories.tiny.scenes.pear-path: scene cannot be reached from the start");
  });

  it("reports a loop, and the scenes that can no longer reach an ending", () => {
    const issues = issuesAfter((c) => {
      const scenes = c.stories[0].scenes;
      scenes[1] = { ...scenes[1], kind: "narration", next: "pear-path" } as typeof scenes[number];
      scenes[2] = { ...scenes[2], kind: "narration", next: "apple-path" } as typeof scenes[number];
    });
    expect(issues.some((issue) => issue.includes("scenes form a loop"))).toBe(true);
    expect(issues).toContain("stories.tiny.scenes.pick: no ending can be reached from this scene");
  });

  it("reports an example shared by two choices, because the answer would be ambiguous", () => {
    const issues = issuesAfter((c) => {
      question(c).choices[1].examples.en[0] = "Apple!";
    });
    expect(issues).toContain('stories.tiny.scenes.pick.choices.took-pear.examples.en: "Apple!" is also an example of "took-apple"');
  });

  it("reports an example that collides with a global intent", () => {
    const issues = issuesAfter((c) => {
      question(c).choices[0].examples.en[0] = "stop";
    });
    expect(issues.some((issue) => issue.includes('global intent "stop"'))).toBe(true);
  });

  it("reports a keyword shared by two choices", () => {
    const issues = issuesAfter((c) => {
      question(c).choices[1].keywords = { en: ["apple"], de: ["birne"] };
    });
    expect(issues.some((issue) => issue.includes('"apple" is also a keyword of "took-apple"'))).toBe(true);
  });

  it("reports a fallback that names a choice the scene does not have", () => {
    const issues = issuesAfter((c) => {
      question(c).fallback.choice = "took-plum";
    });
    expect(issues).toContain('stories.tiny.scenes.pick.fallback.choice: "took-plum" is not a choice of this scene');
  });

  it("reports references to things the ontology does not define", () => {
    const issues = issuesAfter((c) => {
      question(c).skills = ["juggling"];
      question(c).speaker = "nobody";
    });
    expect(issues).toContain('stories.tiny.scenes.pick.skills: unknown skill "juggling"');
    expect(issues).toContain('stories.tiny.scenes.pick.speaker: unknown character "nobody"');
  });

  it("reports a remembered value that the story does not allow", () => {
    const issues = issuesAfter((c) => {
      question(c).choices[0].sets = { fruit: "plum" };
    });
    expect(issues).toContain('stories.tiny.scenes.pick.choices.took-apple.sets.fruit: "plum" is not an allowed value of "fruit"');
  });

  it("reports a skill without an offline activity", () => {
    const issues = issuesAfter((c) => {
      c.ontology.skills[1].activities = [];
    });
    expect(issues).toContain("ontology.skills.sharing.activities: every skill needs at least one offline activity");
  });
});

describe("loadContent", () => {
  it("throws one error that lists every problem", () => {
    const content = tinyContent();
    question(content).fallback.choice = "took-plum";
    question(content).choices[0].next = "nowhere";
    let thrown: unknown;
    try {
      loadContent(content);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ContentError);
    // The broken link is reported, and so is the scene it leaves stranded.
    expect((thrown as ContentError).issues.map((issue) => issue.path)).toEqual([
      "stories.tiny.scenes.pick.next",
      "stories.tiny.scenes.pick.fallback.choice",
      "stories.tiny.scenes.apple-path",
    ]);
  });

  it("rejects content that does not match the schema", () => {
    const content = tinyContent();
    content.stories[0].scenes[0].narration = { en: "Only English", de: "" };
    expect(() => loadContent(content)).toThrow(/narration\.de/);
  });
});
