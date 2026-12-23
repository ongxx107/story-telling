import type { ContentInput } from "@/lib/content/schema";

/**
 * The smallest content that passes validation: one question that branches
 * into two narration scenes which meet again at the ending.
 * Returns a fresh copy each time so a test can break it freely.
 */
export function tinyContent(): ContentInput {
  const both = (text: string) => ({ en: text, de: text });
  return {
    ontology: {
      characters: [{ id: "bo", name: "Bo", species: both("bear"), description: both("A bear.") }],
      skills: [
        { id: "choosing", label: both("Choosing"), description: both("Picking one."), activities: ["walk"] },
        { id: "sharing", label: both("Sharing"), description: both("Giving some."), buildsOn: ["choosing"], activities: ["walk"] },
      ],
      words: [{ id: "apple", term: both("apple"), definition: both("A fruit.") }],
      themes: [{ id: "food", label: both("Food"), description: both("Things to eat.") }],
      activities: [{ id: "walk", title: both("A walk"), description: both("Go outside."), minutes: 5 }],
    },
    globalIntents: [
      {
        key: "stop",
        examples: { en: ["stop", "I want to stop", "no more", "finish now"], de: ["stopp", "ich will aufhören", "nicht mehr", "jetzt Schluss"] },
        reply: both("Okay, we stop."),
      },
    ],
    stories: [
      {
        id: "tiny",
        version: 1,
        title: both("Tiny"),
        summary: both("A tiny story."),
        ageBands: ["3-4"],
        estMinutes: 1,
        start: "pick",
        cover: { backdrop: "meadow", characters: ["bo"] },
        persistentFlags: { fruit: { apple: both("the apple"), pear: both("the pear") } },
        scenes: [
          {
            key: "pick",
            title: both("Pick a fruit"),
            kind: "question",
            art: { backdrop: "meadow", characters: ["bo"] },
            speaker: "bo",
            recall: { flag: "fruit", text: both("Last time you picked {value}.") },
            narration: both("Bo has two fruits."),
            prompt: both("Apple or pear?"),
            skills: ["choosing"],
            vocabulary: ["apple"],
            themes: ["food"],
            choices: [
              {
                key: "took-apple",
                icon: "🍎",
                label: both("Apple"),
                examples: { en: ["apple", "the apple", "I want the apple", "apple please"], de: ["Apfel", "den Apfel", "ich will den Apfel", "Apfel bitte"] },
                keywords: { en: ["apple"], de: ["apfel"] },
                reply: both("An apple!"),
                next: "apple-path",
                sets: { fruit: "apple" },
              },
              {
                key: "took-pear",
                icon: "🍐",
                label: both("Pear"),
                examples: { en: ["pear", "the pear", "I want the pear", "pear please"], de: ["Birne", "die Birne", "ich will die Birne", "Birne bitte"] },
                keywords: { en: ["pear"], de: ["birne"] },
                reply: both("A pear!"),
                next: "pear-path",
                sets: { fruit: "pear" },
                skill: "sharing",
              },
            ],
            fallback: { mode: "clarify", clarify: both("Tap a fruit."), reply: both("Let's take the apple."), choice: "took-apple" },
          },
          {
            key: "apple-path",
            title: both("Apple"),
            kind: "narration",
            art: { backdrop: "meadow", characters: ["bo"] },
            narration: both("Crunch."),
            next: "end",
          },
          {
            key: "pear-path",
            title: both("Pear"),
            kind: "narration",
            art: { backdrop: "meadow", characters: ["bo"] },
            narration: both("Yum."),
            next: "end",
          },
          {
            key: "end",
            title: both("The end"),
            kind: "ending",
            art: { backdrop: "night", characters: ["bo"] },
            narration: both("Good night."),
            invitation: both("Try this:"),
            activity: "walk",
          },
        ],
      },
    ],
  };
}
