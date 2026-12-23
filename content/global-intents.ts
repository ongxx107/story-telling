import type { GlobalIntentInput } from "@/lib/content/schema";

/**
 * Things a child may say in any scene. They are matched the same bounded way
 * as scene choices: against these reviewed examples, with one fixed reply.
 *
 * `grown-up` pauses the story and points to a real person. The app does not
 * try to work out how the child feels and does not record what was said.
 */
export const globalIntents: GlobalIntentInput[] = [
  {
    key: "stop",
    examples: {
      en: ["I want to stop", "stop", "I don't want to play anymore", "I'm tired", "no more story", "I want to finish", "can we stop now", "end the story"],
      de: ["ich will aufhören", "stopp", "ich will nicht mehr spielen", "ich bin müde", "keine Geschichte mehr", "ich möchte Schluss machen", "können wir aufhören", "Geschichte beenden"],
    },
    reply: {
      en: "Okay, we stop here. Thank you for playing with me.",
      de: "In Ordnung, wir hören hier auf. Danke, dass du mitgemacht hast.",
    },
  },
  {
    key: "repeat",
    examples: {
      en: ["say it again", "again please", "what did you say", "I didn't hear you", "can you repeat that", "one more time", "repeat that", "pardon"],
      de: ["sag das noch mal", "noch mal bitte", "was hast du gesagt", "ich habe dich nicht gehört", "kannst du das wiederholen", "noch einmal", "wiederhol das", "wie bitte"],
    },
    reply: {
      en: "Of course, I'll say it again.",
      de: "Na klar, ich sage es noch einmal.",
    },
  },
  {
    key: "unsure",
    examples: {
      en: ["I don't know", "I'm not sure", "no idea", "I can't decide", "what should I say", "hmm, I don't know", "you choose", "it's too hard"],
      de: ["ich weiß nicht", "ich bin mir nicht sicher", "keine Ahnung", "ich kann mich nicht entscheiden", "was soll ich sagen", "hm, weiß ich nicht", "such du aus", "das ist zu schwer"],
    },
    reply: {
      en: "That's all right, take your time. You can also tap one of the pictures.",
      de: "Das ist in Ordnung, lass dir Zeit. Du kannst auch auf eines der Bilder tippen.",
    },
  },
  {
    key: "grown-up",
    examples: {
      en: ["I want my mom", "I want my dad", "I need a grown-up", "where is mommy", "get my dad", "I'm scared", "I feel sad", "something hurts", "I want my grandma", "I need help from a grown-up"],
      de: ["ich will zu Mama", "ich will zu Papa", "ich brauche einen Erwachsenen", "wo ist Mama", "hol Papa", "ich habe Angst", "ich bin traurig", "mir tut etwas weh", "ich will zu Oma", "ich brauche Hilfe von einem Erwachsenen"],
    },
    reply: {
      en: "Let's pause the story. Go and find your grown-up. They are the right person to help you.",
      de: "Wir machen eine Pause mit der Geschichte. Geh zu einem Erwachsenen, der auf dich aufpasst. Dort bekommst du Hilfe.",
    },
  },
  {
    key: "are-you-real",
    examples: {
      en: ["are you real", "are you a real animal", "who are you", "are you alive", "are you a person", "is this real", "are you a robot", "are you my friend"],
      de: ["bist du echt", "bist du ein echtes Tier", "wer bist du", "lebst du", "bist du ein Mensch", "ist das echt", "bist du ein Roboter", "bist du mein Freund"],
    },
    // Said by the narrator, plainly: the characters are fiction, the people nearby are not.
    reply: {
      en: "Everyone in this story is a made-up character. The people around you are real.",
      de: "Alle in dieser Geschichte sind ausgedachte Figuren. Die Menschen um dich herum sind echt.",
    },
  },
];
