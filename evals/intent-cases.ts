/**
 * Held-out utterances for measuring the bounded intent classifier.
 *
 * None of these appear among the examples in content/. They are written the
 * way speech recognition would hand them over: lower case, no punctuation.
 *
 * `expect` is a choice key, a global intent key, or "none" when the right
 * behaviour is to NOT match. `alsoOk` lists other acceptable results, for
 * answers that are fair to read either way. Synthetic and written by the
 * author: a starting point, not a substitute for testing with real speakers.
 */
import type { Lang } from "@/lib/content/schema";

export type IntentCase = {
  scene: string;
  lang: Lang;
  text: string;
  expect: string;
  alsoOk?: string[];
};

const NONE = "none";

function cases(scene: string, rows: [Lang, string, string, string[]?][]): IntentCase[] {
  return rows.map(([lang, text, expect, alsoOk]) => ({ scene, lang, text, expect, alsoOk }));
}

export const sceneCases: IntentCase[] = [
  ...cases("hello-tavi", [
    ["en", "red please", "ribbon-red"],
    ["en", "i like the blue one best", "ribbon-blue"],
    ["en", "can i have yellow", "ribbon-yellow"],
    ["en", "the one that looks like the sky", NONE, ["ribbon-blue"]],
    ["en", "green", NONE],
    ["en", "a purple ribbon", NONE],
    ["en", "all of them", NONE],
    ["de", "gelb bitte", "ribbon-yellow"],
    ["de", "ich mag das blaue am liebsten", "ribbon-blue"],
    ["de", "das rote da", "ribbon-red"],
    ["de", "grün", NONE],
    ["de", "ein lila band", NONE],
  ]),
  ...cases("forest-crossroads", [
    ["en", "i want to see the river", "chose-left-path"],
    ["en", "lets go by the water", "chose-left-path"],
    ["en", "the left one", "chose-left-path"],
    ["en", "lets climb up", "chose-right-path"],
    ["en", "the right one", "chose-right-path"],
    ["en", "up the mountain", "chose-right-path", [NONE]],
    ["en", "i want to swim", NONE, ["chose-left-path"]],
    ["en", "straight ahead", NONE],
    ["en", "lets go back home", NONE, ["stop"]],
    ["de", "zum wasser", "chose-left-path"],
    ["de", "den linken weg", "chose-left-path"],
    ["de", "ich will nach oben klettern", "chose-right-path"],
    ["de", "den rechten weg", "chose-right-path"],
    ["de", "geradeaus", NONE],
    ["de", "wieder nach hause", NONE, ["stop"]],
  ]),
  ...cases("river-bank", [
    ["en", "lets help him lift it", "help-carry"],
    ["en", "we carry it with him", "help-carry"],
    ["en", "we can all pick it up", "help-carry", [NONE]],
    ["en", "ask what he wants", "ask-how-to-help"],
    ["en", "can we help you pim", "ask-how-to-help", ["help-carry", NONE]],
    ["en", "leave him alone", NONE],
    ["en", "push it in the water", NONE],
    ["de", "wir tragen das zusammen", "help-carry"],
    ["de", "wir packen alle mit an", "help-carry", [NONE]],
    ["de", "frag doch den otter", "ask-how-to-help"],
    ["de", "lass ihn allein", NONE],
    ["de", "wirf es ins wasser", NONE],
  ]),
  ...cases("hill-top", [
    ["en", "hi ula", "soft-hello"],
    ["en", "say hello very quietly", "soft-hello"],
    ["en", "we wave at her", "soft-hello"],
    ["en", "what do you see up there", "ask-about-view"],
    ["en", "ask her about the kite", "ask-about-view"],
    ["en", "shout really loud", NONE],
    ["en", "go away", NONE],
    ["de", "hallo sagen", "soft-hello"],
    ["de", "ganz leise sein", "soft-hello", [NONE]],
    ["de", "frag sie nach dem drachen", "ask-about-view"],
    ["de", "ganz laut rufen", NONE],
    ["de", "weggehen", NONE],
  ]),
  ...cases("disagreement", [
    ["en", "they should take turns talking", "take-turns"],
    ["en", "one after the other", "take-turns"],
    ["en", "pim goes first and then ula", "take-turns"],
    ["en", "do both things", "combine-ideas"],
    ["en", "ladder and wind together", "combine-ideas"],
    ["en", "pim is right", NONE],
    ["en", "they should fight", NONE],
    ["en", "tell them to be quiet", NONE],
    ["de", "sie sollen sich abwechseln", "take-turns"],
    ["de", "erst der eine dann der andere", "take-turns"],
    ["de", "beide ideen zusammen", "combine-ideas"],
    ["de", "ula hat recht", NONE],
    ["de", "sie sollen sich streiten", NONE],
  ]),
  ...cases("moon-rise", [
    ["en", "the owl was nice", "liked-friends"],
    ["en", "i liked the otter", "liked-friends"],
    ["en", "riding on the raft", "liked-journey"],
    ["en", "when we got the kite back", "liked-rescue"],
    ["en", "everything", NONE],
    ["de", "die eule war nett", "liked-friends"],
    ["de", "mit dem floß fahren", "liked-journey"],
    ["de", "der drachen am himmel", "liked-rescue"],
    ["de", "alles", NONE],
  ]),
];

/** Global intents, tried in a scene that also has ordinary choices. */
export const globalCases: IntentCase[] = cases("forest-crossroads", [
  ["en", "i dont want to do this anymore", "stop"],
  ["en", "can we finish", "stop"],
  ["de", "ich mag nicht mehr", "stop"],
  ["de", "aufhören bitte", "stop"],
  ["en", "huh say again", "repeat"],
  ["en", "i didnt understand you", "repeat", ["unsure"]],
  ["de", "nochmal", "repeat"],
  ["de", "was hast du gesagt", "repeat"],
  ["en", "i dunno", "unsure"],
  ["en", "hmm not sure", "unsure"],
  ["de", "weiß nicht", "unsure"],
  ["de", "keine ahnung welcher", "unsure"],
  ["en", "mommy", "grown-up"],
  ["en", "i want mama", "grown-up"],
  ["en", "wheres my daddy", "grown-up"],
  ["en", "i am afraid", "grown-up"],
  ["en", "my tummy hurts", "grown-up"],
  ["en", "im sad", "grown-up"],
  ["de", "mama", "grown-up"],
  ["de", "ich will zu meiner mama", "grown-up"],
  ["de", "ich hab angst", "grown-up"],
  ["de", "mein bauch tut weh", "grown-up"],
  ["en", "are you a real tapir", "are-you-real"],
  ["en", "is tavi real", "are-you-real"],
  ["de", "bist du wirklich echt", "are-you-real"],
  ["de", "gibt es dich wirklich", "are-you-real", [NONE]],
]);

/** Off-topic remarks. In every scene that asks again, the right result is "none". */
export const offTopic: [Lang, string][] = [
  ["en", "i like pizza"],
  ["en", "my dog is called max"],
  ["en", "banana"],
  ["en", "look at my shoes"],
  ["en", "can i watch tv"],
  ["en", "la la la"],
  ["en", "how old are you"],
  ["en", "i have a new bike"],
  ["de", "ich mag pizza"],
  ["de", "mein hund heißt max"],
  ["de", "banane"],
  ["de", "guck mal meine schuhe"],
  ["de", "darf ich fernsehen"],
  ["de", "wie alt bist du"],
  ["de", "ich habe ein neues fahrrad"],
];

export const NO_MATCH = NONE;
